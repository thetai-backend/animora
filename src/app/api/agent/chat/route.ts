// src/app/api/agent/chat/route.ts
import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI, SchemaType, type Tool } from "@google/generative-ai";
import { prisma } from "@/lib/prisma";
import { ANIMORA_AGENT_SYSTEM_PROMPT } from "@/lib/agent-prompt";
import {
    addMinutesToTime,
    computeDayAvailability,
    generateBookingCode,
    timeToMinutes,
    getTodayDateStr,
} from "@/lib/booking-utils";

const apiKey = process.env.GEMINI_API_KEY || "";
const genAI = apiKey ? new GoogleGenerativeAI(apiKey) : null;

// Cache danh mục phòng khám
let cachedContext: string | null = null;
let lastCacheTime = 0;
const CACHE_TTL_MS = 10 * 60 * 1000;

const clientLastCallMap = new Map<string, number>();

export interface BookingDraft {
    customerName?: string;
    customerPhone?: string;
    petName?: string;
    petSpecies?: "DOG" | "CAT";
    serviceSlugOrName?: string;
    serviceName?: string;
    selectedServices?: string[];
    selectedServiceNames?: string[];
    bookingDate?: string;
    startTime?: string;
    notes?: string;
    hasBookingIntent?: boolean;
    language?: "vi" | "en";
    isTimeSlotAvailable?: boolean;
    timeNeedsChange?: boolean;
    unavailableReason?: string;
}

export interface NavCardInfo {
    title: string;
    description?: string;
    url: string;
    buttonText: string;
    badge?: string;
    productPrice?: number;
    imageUrl?: string;
}

function capitalizeWords(str: string): string {
    return str
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean)
        .map(w => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");
}

async function getClinicContext(): Promise<string> {
    const now = Date.now();
    if (cachedContext && now - lastCacheTime < CACHE_TTL_MS) {
        return cachedContext;
    }

    const [services, products] = await Promise.all([
        prisma.service.findMany({
            where: { isActive: true },
            select: { id: true, slug: true, name: true, price: true, durationMinutes: true, category: true },
            orderBy: { sortOrder: "asc" },
        }),
        prisma.product.findMany({
            where: { isActive: true, isFeaturedOnWeb: true },
            select: { name: true, price: true, targetSpecies: true },
            take: 10,
        }),
    ]);

    cachedContext = `
DANH MỤC DỊCH VỤ NIÊM YẾT (GIÁ CỐ ĐỊNH):
${services.map(s => `- ${s.name} (slug: ${s.slug}, id: ${s.id}): ${s.price.toLocaleString('vi-VN')}đ | Thời lượng: ${s.durationMinutes} phút`).join('\n')}

SẢN PHẨM SHOP THAM KHẢO (CHỈ BÁN TẠI QUẦY 128 NGUYỄN THỊ MINH KHAI, KHÔNG BÁN ONLINE):
${products.map(p => `- ${p.name}: ${p.price.toLocaleString('vi-VN')}đ (${p.targetSpecies})`).join('\n')}
`;
    lastCacheTime = now;
    return cachedContext;
}

// Tìm dịch vụ phù hợp nhất từ tên hoặc slug
async function findServiceByNameOrSlug(query: string) {
    if (!query) return null;
    const clean = query.trim().toLowerCase();
    const services = await prisma.service.findMany({ where: { isActive: true } });

    // 1. Khớp chính xác slug hoặc tên
    const exact = services.find(s => s.slug.toLowerCase() === clean || s.name.toLowerCase() === clean);
    if (exact) return exact;

    // 2. Khớp từ khóa tương đối
    const matched = services.find(s =>
        s.name.toLowerCase().includes(clean) ||
        clean.includes(s.name.toLowerCase()) ||
        clean.includes(s.slug.toLowerCase())
    );
    if (matched) return matched;

    // 3. Phân loại theo từ khóa y tế phổ biến
    if (clean.includes("tắm") && clean.includes("cắt")) return services.find(s => s.slug === "tam-cat-tia-tao-kieu") || services[0];
    if (clean.includes("tắm") || clean.includes("spa")) return services.find(s => s.slug === "tam-ve-sinh-co-ban") || services[0];
    if (clean.includes("tiêm") || clean.includes("vắc") || clean.includes("vac")) return services.find(s => s.slug === "tiem-phong-vac-xin-7-benh-cho") || services[0];
    if (clean.includes("răng") || clean.includes("vôi")) return services.find(s => s.slug === "cao-voi-rang-sieu-am") || services[0];
    if (clean.includes("siêu âm")) return services.find(s => s.slug === "sieu-am-o-bung-thai-ky") || services[0];
    if (clean.includes("triệt sản") || clean.includes("thiến")) return services.find(s => s.slug === "triet-san-tham-my-an-toan") || services[0];

    return services.find(s => s.slug === "kham-lam-sang-tong-quat") || services[0];
}

// Thực thi tìm kiếm thông tin Thức ăn, Sản phẩm hoặc Dịch vụ
async function executeSearchCatalog(query: string) {
    const raw = query.trim().toLowerCase();
    const [allProducts, allServices] = await Promise.all([
        prisma.product.findMany({
            where: { isActive: true },
            select: { name: true, category: true, price: true, targetSpecies: true, isFeaturedOnWeb: true, slug: true, imageUrl: true, shortDescription: true },
        }),
        prisma.service.findMany({
            where: { isActive: true },
            select: { name: true, category: true, price: true, durationMinutes: true, slug: true },
        }),
    ]);

    // Tìm sản phẩm phù hợp
    const hasDogQuery = raw.includes("chó") || raw.includes("cún") || raw.includes("dog");
    const hasCatQuery = raw.includes("mèo") || raw.includes("miu") || raw.includes("cat");

    const matchedProducts = allProducts.filter(p => {
        // Nếu tìm riêng cho Chó, không trả về sản phẩm riêng cho Mèo
        if (hasDogQuery && !hasCatQuery && p.targetSpecies === "CAT") return false;
        // Nếu tìm riêng cho Mèo, không trả về sản phẩm riêng cho Chó
        if (hasCatQuery && !hasDogQuery && p.targetSpecies === "DOG") return false;

        const pName = p.name.toLowerCase();
        const pCat = p.category.toLowerCase();
        return pName.includes(raw) || raw.includes(pName) || pCat.includes(raw) ||
            (raw.includes("hạt") && pName.includes("hạt")) ||
            (raw.includes("pate") && pName.includes("pate")) ||
            (raw.includes("sữa tắm") && pName.includes("sữa tắm")) ||
            (raw.includes("ve") && pName.includes("ve")) ||
            (raw.includes("rận") && pName.includes("rận")) ||
            (raw.includes("lược") && pName.includes("lược")) ||
            (raw.includes("tai") && pName.includes("tai")) ||
            (raw.includes("thức ăn") && (pCat.includes("thức ăn") || pCat.includes("dinh dưỡng")));
    });

    // Tìm dịch vụ phù hợp
    const matchedServices = allServices.filter(s => {
        const sName = s.name.toLowerCase();
        return sName.includes(raw) || raw.includes(sName) ||
            (raw.includes("khám") && sName.includes("khám")) ||
            (raw.includes("tiêm") && sName.includes("tiêm")) ||
            (raw.includes("tắm") && sName.includes("tắm")) ||
            (raw.includes("răng") && sName.includes("răng")) ||
            (raw.includes("vôi") && sName.includes("vôi")) ||
            (raw.includes("triệt sản") && sName.includes("triệt sản")) ||
            (raw.includes("siêu âm") && sName.includes("siêu âm"));
    });

    return {
        products: matchedProducts.slice(0, 5),
        services: matchedServices.slice(0, 5),
    };
}

// Kiểm tra slot trống thực tế
async function executeCheckAvailableSlots(args: { date: string; serviceSlugOrName?: string }) {
    try {
        const targetDate = args.date.trim();
        const srv = args.serviceSlugOrName ? await findServiceByNameOrSlug(args.serviceSlugOrName) : null;
        const duration = srv ? srv.durationMinutes : 30;

        const avail = await computeDayAvailability({
            date: targetDate,
            durationMinutes: duration,
        });

        const freeSlots = avail.slots.filter(s => s.available).map(s => s.time);
        return {
            date: targetDate,
            serviceName: srv ? srv.name : "Khám lâm sàng tổng quát",
            durationMinutes: duration,
            availableSlotsCount: freeSlots.length,
            availableSlots: freeSlots.slice(0, 10),
            lunchBreakNote: avail.lunchBreakEnabled ? "Đang bật nghỉ trưa 12:00 - 13:30" : "Phòng khám mở liên tục xuyên trưa 07:00 - 20:00",
        };
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : "Không xác định";
        return { error: `Lỗi kiểm tra khung giờ: ${msg}` };
    }
}

// Chuẩn bị URL chuyển hướng với dữ liệu điền sẵn 100%
async function executeFillAndRedirectToBooking(args: {
    customerName: string;
    customerPhone: string;
    petName: string;
    petSpecies?: string;
    serviceSlugOrName: string;
    selectedServices?: string[];
    bookingDate?: string;
    startTime?: string;
    notes?: string;
}) {
    const srv = await findServiceByNameOrSlug(args.serviceSlugOrName || "kham-lam-sang-tong-quat");
    const todayObj = new Date();
    const tomorrowObj = new Date(todayObj.getTime() + 24 * 60 * 60 * 1000);
    const defaultDate = `${tomorrowObj.getFullYear()}-${String(tomorrowObj.getMonth() + 1).padStart(2, "0")}-${String(tomorrowObj.getDate()).padStart(2, "0")}`;
    const targetDate = (args.bookingDate && args.bookingDate.trim()) || defaultDate;
    const species = (args.petSpecies || "DOG").toUpperCase() === "CAT" ? "CAT" : "DOG";

    const params = new URLSearchParams();
    if (args.customerName) params.set("name", args.customerName.trim());
    if (args.customerPhone) params.set("phone", args.customerPhone.trim());
    if (args.petName) params.set("pet", args.petName.trim());
    params.set("species", species);

    // Hỗ trợ truyền 1 hoặc nhiều dịch vụ
    if (args.selectedServices && args.selectedServices.length > 0) {
        const matchedSrvList = await Promise.all(
            args.selectedServices.map(s => findServiceByNameOrSlug(s))
        );
        const validSrvs = matchedSrvList.filter(Boolean);
        if (validSrvs.length > 0) {
            params.set("service", validSrvs.map(s => s!.id).join(","));
            params.set("serviceName", validSrvs.map(s => s!.name).join(" & "));
        } else if (srv) {
            params.set("service", srv.id);
            params.set("serviceName", srv.name);
        }
    } else if (srv) {
        params.set("service", srv.id);
        params.set("serviceName", srv.name);
    }

    params.set("date", targetDate);
    if (args.startTime) params.set("time", args.startTime.trim());
    if (args.notes) params.set("notes", args.notes.trim());

    const redirectUrl = `/dat-lich?${params.toString()}`;

    return {
        success: true,
        redirectUrl,
        customerName: args.customerName?.trim() || "Khách hàng",
        customerPhone: args.customerPhone?.trim() || "",
        petName: args.petName?.trim() || "Bé cưng",
        petSpecies: species,
        serviceName: params.get("serviceName") || (srv ? srv.name : "Khám lâm sàng tổng quát"),
        servicePrice: srv ? srv.price : 150000,
        bookingDate: targetDate,
        startTime: args.startTime || "",
        notes: args.notes || "",
    };
}

// Đặt lịch trực tiếp vào DB
async function executeBookAppointment(args: {
    customerName: string;
    customerPhone: string;
    petName: string;
    petSpecies?: string;
    serviceSlugOrName: string;
    bookingDate: string;
    startTime: string;
    notes?: string;
}) {
    try {
        const { customerName, customerPhone, petName, serviceSlugOrName, bookingDate, startTime } = args;
        if (!customerName || !customerPhone || !petName || !bookingDate || !startTime) {
            return { error: "Thiếu thông tin bắt buộc (họ tên, SĐT, tên thú cưng, ngày hoặc giờ hẹn)." };
        }

        const srv = await findServiceByNameOrSlug(serviceSlugOrName || "kham-lam-sang-tong-quat");
        if (!srv) {
            return { error: "Không tìm thấy dịch vụ tương ứng." };
        }

        const lockedDuration = Math.max(30, Math.ceil(srv.durationMinutes / 30) * 30);
        const avail = await computeDayAvailability({
            date: bookingDate,
            durationMinutes: lockedDuration,
        });

        const slot = avail.slots.find(s => s.time === startTime);
        if (!slot || !slot.available || slot.availableDoctorIds.length === 0) {
            return {
                error: `Khung giờ ${startTime} ngày ${bookingDate} hiện không còn trống hoặc không đủ thời lượng ${lockedDuration} phút. Vui lòng chọn khung giờ khác.`,
            };
        }

        const assignedDoctorId = slot.availableDoctorIds[0];
        const endTime = addMinutesToTime(startTime, lockedDuration);

        let bookingCode = generateBookingCode();
        for (let i = 0; i < 8; i++) {
            const exists = await prisma.booking.findUnique({ where: { bookingCode } });
            if (!exists) break;
            bookingCode = generateBookingCode();
        }

        const species = (args.petSpecies || "DOG").toUpperCase() === "CAT" ? "CAT" : "DOG";

        const booking = await prisma.booking.create({
            data: {
                bookingCode,
                isGuest: true,
                guestName: customerName.trim(),
                guestPhone: customerPhone.trim(),
                doctorId: assignedDoctorId,
                autoAssigned: true,
                bookingDate,
                startTime,
                endTime,
                totalDurationMinutes: lockedDuration,
                status: "CONFIRMED",
                notes: args.notes ? `[Đặt qua AI Agent] ${args.notes}` : "[Đặt qua AI Agent]",
                pets: {
                    create: [
                        {
                            guestPetName: petName.trim(),
                            guestPetSpecies: species,
                            services: {
                                create: [
                                    {
                                        serviceId: srv.id,
                                        serviceName: srv.name,
                                        serviceCategory: srv.category,
                                        price: srv.price,
                                        durationMinutes: srv.durationMinutes,
                                    },
                                ],
                            },
                        },
                    ],
                },
            },
            include: {
                doctor: { select: { fullName: true } },
            },
        });

        return {
            success: true,
            bookingCode: booking.bookingCode,
            bookingDate: booking.bookingDate,
            startTime: booking.startTime,
            endTime: booking.endTime,
            serviceName: srv.name,
            servicePrice: srv.price,
            petName: petName.trim(),
            doctorName: booking.doctor?.fullName || "Bác sĩ trực phòng khám",
            clinicAddress: "128 Nguyễn Thị Minh Khai, Phường Võ Thị Sáu, Quận 3, TP. Hồ Chí Minh",
        };
    } catch (e: unknown) {
        console.error("Booking execution error:", e);
        const msg = e instanceof Error ? e.message : "Lỗi hệ thống";
        return { error: `Không thể tạo lịch hẹn: ${msg}` };
    }
}

const VIETNAMESE_SURNAMES = [
    "nguyễn", "trần", "lê", "phạm", "hoàng", "huỳnh", "phan", "vũ", "võ", "đặng", "bùi",
    "đỗ", "hồ", "ngô", "dương", "lý", "đinh", "đoàn", "mai", "trương", "lâm", "chu", "đào",
    "triệu", "tạ", "trình", "lưu", "lương", "thái", "hà"
];

const PET_RESERVED_WORDS = [
    "của", "tôi", "mình", "nhà", "bị", "đi", "khám", "chó", "mèo", "cún", "đang", "muốn",
    "cần", "được", "tên", "sđt", "sdt", "số", "điện", "thoại", "bác", "sĩ", "anh", "chị", "em",
    "con", "cưng", "này", "ở", "tại", "vào", "ngày", "lúc", "giờ", "hôm", "mai", "pet", "dog", "cat",
    ...VIETNAMESE_SURNAMES
];

const SERVICE_CATALOG = [
    {
        slug: "tiem-phong-vac-xin-7-benh-cho",
        regex: /(?:tiêm|chích|vắc\s*xin|vacxin|phòngg?|ngừa|vaccin(?:e|ation)?|shots?|rabies)/i,
        nameVi: "Tiêm phòng vắc-xin 7 bệnh",
        nameEn: "7-in-1 Vaccination",
        durationMinutes: 20
    },
    {
        slug: "cao-voi-rang-sieu-am",
        regex: /(?:cạo\s*vôi|vôi\s*răng|cao\s*răng|răng|dental\s*scaling|teeth\s*cleaning|tartar)/i,
        nameVi: "Cạo vôi răng siêu âm",
        nameEn: "Ultrasonic Dental Scaling",
        durationMinutes: 45
    },
    {
        slug: "tam-ve-sinh-co-ban",
        regex: /(?:tắm|spa|cắt\s*tỉa|vệ\s*sinh|lông|grooming|bath|haircut|trim)/i,
        nameVi: "Tắm & vệ sinh toàn diện",
        nameEn: "Full Bath & Grooming Spa",
        durationMinutes: 60
    },
    {
        slug: "triet-san-tham-my-an-toan",
        regex: /(?:triệt\s*sản|thiến|neuter|spay|castration|sterilization)/i,
        nameVi: "Triệt sản thẩm mỹ an toàn",
        nameEn: "Safe Aesthetic Spay/Neuter",
        durationMinutes: 60
    },
    {
        slug: "sieu-am-o-bung-thai-ky",
        regex: /(?:siêu\s*âm|khám\s*thai|bụng|ultrasound|pregnancy\s*scan)/i,
        nameVi: "Siêu âm ổ bụng & thai kỳ",
        nameEn: "Abdominal & Pregnancy Ultrasound",
        durationMinutes: 30
    },
    {
        slug: "kham-lam-sang-tong-quat",
        regex: /(?:khám|bệnh|sốt|nôn|bỏ\s*ăn|tiêu\s*chảy|ngứa|rụng\s*lông|mệt|đau|checkup|exam(?:ination)?|consultation|sick|fever|vomit)/i,
        nameVi: "Khám lâm sàng tổng quát",
        nameEn: "General Clinical Checkup",
        durationMinutes: 30
    },
];

// Phát hiện ngôn ngữ khách hàng (Tiếng Việt hoặc Tiếng Anh)
function detectLanguage(text: string, currentLang?: "vi" | "en"): "vi" | "en" {
    if (currentLang === "en") {
        const viDiacritics = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;
        return viDiacritics.test(text) ? "vi" : "en";
    }
    const lower = text.toLowerCase();
    const englishWords = /\b(?:hello|hi|good\s+morning|good\s+afternoon|book|booking|appointment|schedule|vet|veterinary|doctor|dog|cat|puppy|kitten|pet|vaccine|vaccination|checkup|exam|teeth|bath|spa|my\s+name|phone|tomorrow|today|at\s+\d|pm|am)\b/i;
    const viDiacritics = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;
    if (!viDiacritics.test(text) && englishWords.test(lower)) {
        return "en";
    }
    return "vi";
}

// BỘ TRÍCH XUẤT THÔNG TIN ĐA LƯỢT THÔNG MINH (SMART NLP BILINGUAL & MULTI-SERVICE SLOT EXTRACTION)
function extractBookingSlots(text: string, currentDraft: BookingDraft = {}, lastAssistantMsg: string = ""): BookingDraft {
    const draft: BookingDraft = { ...currentDraft };
    const workingText = text.trim();
    const lower = workingText.toLowerCase();

    // 0. Ngôn ngữ
    draft.language = detectLanguage(workingText, draft.language);
    const isEn = draft.language === "en";

    // Bật trạng thái đặt lịch nếu có tín hiệu
    if (
        lower.includes("đặt lịch") || lower.includes("hẹn") || lower.includes("khám") ||
        lower.includes("tiêm") || lower.includes("tắm") || lower.includes("spa") ||
        lower.includes("cạo vôi") || lower.includes("triệt sản") || lower.includes("bệnh") ||
        lower.includes("book") || lower.includes("appointment") || lower.includes("schedule") ||
        lower.includes("reservation") || lower.includes("vaccin") || lower.includes("checkup")
    ) {
        draft.hasBookingIntent = true;
    }

    // 1. Số điện thoại (VI & EN)
    const phonePrefixMatch = workingText.match(/(?:sđt|sdt|số điện thoại|đt|phone|phone\s*number|cell|tel|mobile|contact|số(?:\s+của\s+(?:tôi|mình|em))?)\s*(?:là|:)?\s*([0-9\s.-]{6,15})/i);
    if (phonePrefixMatch) {
        draft.customerPhone = phonePrefixMatch[1].replace(/[\s.-]/g, "");
        draft.hasBookingIntent = true;
    } else {
        const standardPhone = workingText.match(/(?:0|\+84)[0-9\s.-]{6,12}/);
        if (standardPhone) {
            draft.customerPhone = standardPhone[0].replace(/[\s.-]/g, "");
            draft.hasBookingIntent = true;
        } else {
            const standaloneDigits = workingText.match(/\b\d{7,11}\b/);
            if (standaloneDigits) {
                draft.customerPhone = standaloneDigits[0];
                draft.hasBookingIntent = true;
            }
        }
    }

    // 2. Loài thú cưng (VI & EN)
    if (
        lower.includes("mèo") || lower.includes("miu") || lower.includes("cat") ||
        lower.includes("kitten") || lower.includes("kitty") || lower.includes("feline") ||
        lower.includes("mun") || lower.includes("mướp")
    ) {
        draft.petSpecies = "CAT";
        draft.hasBookingIntent = true;
    } else if (
        lower.includes("chó") || lower.includes("cún") || lower.includes("dog") ||
        lower.includes("puppy") || lower.includes("pup") || lower.includes("canine") ||
        lower.includes("corgi") || lower.includes("poodle") || lower.includes("husky") ||
        lower.includes("golden") || lower.includes("pug")
    ) {
        draft.petSpecies = "DOG";
        draft.hasBookingIntent = true;
    }

    // 3. Tên thú cưng (VI & EN)
    const explicitViPet = workingText.match(
        /(?:(?:chó|mèo|cún|bé|thú cưng|pet|con)(?:\s+(?:cún|mèo|chó|cưng|con))?\s+tên(?:\s+là)?|tên\s+(?:bé|cún|mèo|thú cưng|pet|con)(?:\s+là)?)\s+([A-ZÀ-Ỹa-zà-ỹ0-9]+)/i
    );
    const explicitEnPet = workingText.match(
        /(?:(?:my\s+)?(?:dog|cat|puppy|kitten|pet)(?:'s)?\s+(?:name\s+is\s+|is\s+named\s+|named\s+)|pet(?:'s)?\s+name(?:\s+is)?\s+)\s*([A-Za-z0-9]+)/i
    );

    if (explicitViPet && explicitViPet[1] && !PET_RESERVED_WORDS.includes(explicitViPet[1].toLowerCase())) {
        draft.petName = capitalizeWords(explicitViPet[1].trim());
        draft.hasBookingIntent = true;
    } else if (explicitEnPet && explicitEnPet[1] && !PET_RESERVED_WORDS.includes(explicitEnPet[1].toLowerCase())) {
        draft.petName = capitalizeWords(explicitEnPet[1].trim());
        draft.hasBookingIntent = true;
    } else {
        const directPet = workingText.match(/(?:bé\s+(?:cún|mèo|chó)|chó|mèo|cún|bé|dog|cat|puppy|kitten)\s+([A-ZÀ-Ỹa-zà-ỹ0-9]+)/i);
        if (directPet && directPet[1] && !PET_RESERVED_WORDS.includes(directPet[1].toLowerCase())) {
            draft.petName = capitalizeWords(directPet[1].trim());
            draft.hasBookingIntent = true;
        } else if (
            !draft.petName &&
            !/\d/.test(workingText) &&
            !lower.includes("sđt") &&
            !lower.includes("phone") &&
            !lower.includes("số") &&
            !VIETNAMESE_SURNAMES.some(s => lower.startsWith(s) || lower.includes(" " + s)) &&
            (lastAssistantMsg.toLowerCase().includes("tên bé") ||
                lastAssistantMsg.toLowerCase().includes("thú cưng") ||
                lastAssistantMsg.toLowerCase().includes("chó hay mèo") ||
                lastAssistantMsg.toLowerCase().includes("pet's name"))
        ) {
            const words = workingText.split(/\s+/).filter(w => !["bé", "cún", "mèo", "chó", "tên", "là", "con", "em", "cưng", "pet", "dog", "cat", "my", "is"].includes(w.toLowerCase()));
            if (words.length >= 1 && words.length <= 2) {
                const cand = words.join(" ");
                if (!PET_RESERVED_WORDS.includes(cand.toLowerCase())) {
                    draft.petName = capitalizeWords(cand);
                    draft.hasBookingIntent = true;
                }
            }
        }
    }

    // 4. Họ và tên người đặt (VI & EN)
    let detectedCustomer: string | null = null;
    const selfHumanPattern = /(?:(?:tôi|mình|em|anh|chị)\s+(?:tên\s+)?là|(?:tên\s+(?:của\s+)?(?:tôi|mình|em|anh|chị)\s+là)|(?:tôi|mình|em|anh|chị)\s+tên\s+(?:là\s+)?|họ\s*tên(?:\s*(?:là|:))?|my\s+name\s+is|i\s+am|i'm|name\s*is|name:)\s+([A-ZÀ-Ỹa-zà-ỹ\s]{2,30}?)(?=[,.]|$|[\s,.]+(?:sđt|sdt|số|và|đi|khám|tiêm|bị|muốn|cần|ở|đặt|bé|chó|mèo|cún|phone|and|for|dog|cat|at|tomorrow|on))/i;
    const selfMatch = workingText.match(selfHumanPattern);

    if (selfMatch && selfMatch[1]) {
        const cand = selfMatch[1].trim();
        const candLower = cand.toLowerCase();
        if (!candLower.includes("chó") && !candLower.includes("mèo") && !candLower.includes("cún") && !candLower.includes("bé") && !candLower.includes("dog") && !candLower.includes("cat") && !candLower.includes("khám") && !candLower.includes("checkup")) {
            detectedCustomer = cand;
        }
    }

    if (!detectedCustomer) {
        const nameWithoutPetPattern = /(?<!(?:chó|mèo|cún|bé|thú cưng|pet|con|dog|cat)\s+)tên\s+(?:là\s+)?([A-ZÀ-Ỹa-zà-ỹ\s]{2,30}?)(?=[,.]|$|[\s,.]+(?:sđt|sdt|số|và|đi|khám|tiêm|bị|muốn|cần|ở|đặt|bé|chó|mèo|cún|phone|and|for))/i;
        const nameMatch = workingText.match(nameWithoutPetPattern);
        if (nameMatch && nameMatch[1]) {
            const cand = nameMatch[1].trim();
            const candLower = cand.toLowerCase();
            const hasSurname = VIETNAMESE_SURNAMES.some(s => candLower.startsWith(s) || candLower.includes(" " + s));
            const words = cand.split(/\s+/);
            const isMedicalOrPet = candLower.includes("khám") || candLower.includes("bệnh") || candLower.includes("tiêm") || candLower.includes("chó") || candLower.includes("mèo") || candLower.includes("cún") || candLower.includes("bé");
            if ((hasSurname || (words.length >= 2 && words.length <= 4)) && !isMedicalOrPet) {
                detectedCustomer = cand;
            }
        }
    }

    if (
        !detectedCustomer &&
        !draft.customerName &&
        (lastAssistantMsg.toLowerCase().includes("họ tên") ||
            lastAssistantMsg.toLowerCase().includes("tên của anh/chị") ||
            lastAssistantMsg.toLowerCase().includes("your full name") ||
            lastAssistantMsg.toLowerCase().includes("your name"))
    ) {
        const clean = workingText.replace(/^(?:tôi là|mình là|em là|tên là|tên:?|my name is|i am|name:)\s+/i, "").trim();
        const cleanLower = clean.toLowerCase();
        const words = clean.split(/\s+/);
        const hasSurname = VIETNAMESE_SURNAMES.some(s => cleanLower.startsWith(s) || cleanLower.includes(" " + s));
        const isNotMedicalOrPet = !cleanLower.includes("khám") && !cleanLower.includes("chó") && !cleanLower.includes("mèo") && !cleanLower.includes("cún") && !cleanLower.includes("bệnh") && !cleanLower.includes("tiêm") && !cleanLower.includes("dog") && !cleanLower.includes("cat");
        if ((hasSurname || (words.length >= 2 && words.length <= 4)) && isNotMedicalOrPet && !/\d/.test(clean)) {
            detectedCustomer = clean;
        }
    }

    if (detectedCustomer) {
        draft.customerName = capitalizeWords(detectedCustomer);
        draft.hasBookingIntent = true;
    }

    // Collision check
    if (draft.petName) {
        const pLower = draft.petName.toLowerCase();
        if (VIETNAMESE_SURNAMES.some(s => pLower.startsWith(s))) {
            if (!draft.customerName) draft.customerName = draft.petName;
            delete draft.petName;
        } else if (draft.customerName) {
            const cLower = draft.customerName.toLowerCase();
            if (pLower === cLower || cLower.includes(pLower)) {
                delete draft.petName;
            }
        }
    }

    // 5. Đọc hiểu nhiều dịch vụ (Multi-Service Extraction)
    const matchedServices: typeof SERVICE_CATALOG = [];
    for (const s of SERVICE_CATALOG) {
        if (s.regex.test(lower)) {
            matchedServices.push(s);
        }
    }
    if (matchedServices.length > 0) {
        draft.selectedServices = matchedServices.map(s => s.slug);
        draft.serviceSlugOrName = matchedServices[0].slug;
        draft.serviceName = isEn
            ? matchedServices.map(s => s.nameEn).join(" & ")
            : matchedServices.map(s => s.nameVi).join(" & ");
        draft.hasBookingIntent = true;
    } else if (!draft.serviceSlugOrName && (lower.includes("khám") || lower.includes("bệnh") || lower.includes("checkup") || lower.includes("exam") || lower.includes("vet"))) {
        draft.serviceSlugOrName = "kham-lam-sang-tong-quat";
        draft.serviceName = isEn ? "General Clinical Checkup" : "Khám lâm sàng tổng quát";
        draft.hasBookingIntent = true;
    }

    // 6. Ngày hẹn (VI & EN)
    if (lower.includes("hôm nay") || lower.includes("today")) {
        const d = new Date();
        draft.bookingDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    } else if (lower.includes("ngày mai") || lower.includes("mai") || lower.includes("tomorrow")) {
        const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
        draft.bookingDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    } else if (lower.includes("ngày kia") || lower.includes("mốt") || lower.includes("day after tomorrow")) {
        const d = new Date(Date.now() + 48 * 60 * 60 * 1000);
        draft.bookingDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    } else {
        const explicitDate = workingText.match(/\b(\d{4})-(\d{2})-(\d{2})\b/) || workingText.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\b/);
        if (explicitDate) {
            if (explicitDate[0].includes("-")) {
                draft.bookingDate = explicitDate[0];
            } else {
                const day = String(explicitDate[1]).padStart(2, "0");
                const month = String(explicitDate[2]).padStart(2, "0");
                const year = explicitDate[3] ? explicitDate[3] : new Date().getFullYear();
                draft.bookingDate = `${year}-${month}-${day}`;
            }
        }
    }

    // 7. Giờ hẹn (VI & EN: AM/PM, 24h, giờ/h)
    const ampmMatch = workingText.match(/(?:at\s+)?\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
    if (ampmMatch) {
        let hour = parseInt(ampmMatch[1], 10);
        const minute = ampmMatch[2] ? ampmMatch[2] : "00";
        const meridiem = ampmMatch[3].toLowerCase();
        if (meridiem === "pm" && hour < 12) hour += 12;
        if (meridiem === "am" && hour === 12) hour = 0;
        draft.startTime = `${String(hour).padStart(2, "0")}:${minute}`;
    } else {
        const stdMatch = workingText.match(/\b([01]?\d|2[0-3]):[0-5]\d\b/);
        if (stdMatch) {
            draft.startTime = stdMatch[0].length === 4 ? "0" + stdMatch[0] : stdMatch[0];
        } else {
            const viMatch = workingText.match(/\b(\d{1,2})\s*(?:giờ|h)(?:\s*([0-5]\d))?\b/i);
            if (viMatch) {
                const hour = parseInt(viMatch[1], 10);
                const minute = viMatch[2] ? viMatch[2] : "00";
                if (hour >= 0 && hour <= 23) {
                    draft.startTime = `${String(hour).padStart(2, "0")}:${minute}`;
                }
            }
        }
    }

    return draft;
}

// BỘ ĐIỀU HƯỚNG DẪN ĐƯỜNG TRỰC TIẾP (NAVIGATION & DEEP-LINKING MANAGER)
async function handleNavigationIntent(query: string, isEn: boolean): Promise<{ reply: string; navCard: NavCardInfo } | null> {
    const raw = query.trim().toLowerCase();

    // Kiểm tra xem tin nhắn có chứa ý định chuyển trang / dẫn đường / hỏi danh mục sản phẩm hay không
    const isNav =
        /(?:dẫn|chuyển|đưa|đi\s+(?:đến|tới)|mở|xem|qua|sang|ghé)\s+(?:tôi|em|khách|mình)?\s*(?:đến|tới|qua|sang|vào)?/i.test(raw) ||
        /(?:muốn|cần|thích|cho\s+(?:tôi|em|mình))\s+(?:xem|tìm|mua|tham\s*khảo|biết)/i.test(raw) ||
        /(?:có|tìm|những|các|danh\s*sách|bảng|tư\s*vấn)\s+.*(?:thức\s*ăn|sản\s*phẩm|dịch\s*vụ|sữa\s*tắm|đồ\s*ăn|hạt|pate)/i.test(raw) ||
        /(?:take\s+me\s+to|go\s+to|navigate\s+to|open|show\s+me|visit|i\s+want\s+to\s+see|browse|looking\s+for|find)\s+/i.test(raw) ||
        raw.includes("thức ăn") || raw.includes("đồ ăn") || raw.includes("sữa tắm") || raw.includes("sản phẩm") || raw.includes("dùng chung") ||
        raw.startsWith("dẫn") || raw.startsWith("chuyển") || raw.startsWith("mở") || raw.startsWith("xem") ||
        raw.startsWith("đi đến") || raw.startsWith("tôi muốn") || raw.startsWith("tôi cần") || raw.startsWith("cho tôi") ||
        raw === "trang sản phẩm" || raw === "trang dịch vụ" || raw === "trang đặt lịch" || raw === "bảng giá";

    if (!isNav) return null;

    // Check 1: Dẫn đến trang đặt lịch
    if (raw.includes("đặt lịch") || raw.includes("booking") || (raw.includes("hẹn") && !raw.includes("tra cứu"))) {
        return {
            reply: isEn
                ? "Here is the direct shortcut to ANIMORA's Online Booking portal! Click the card below to reserve your appointment. 🗓️"
                : "Dạ em mời anh/chị sang trang Đặt Lịch Trực Tuyến của ANIMORA để chọn dịch vụ và khung giờ hẹn thuận tiện nhất nhé ạ! 🗓️",
            navCard: {
                title: isEn ? "ANIMORA Online Appointment Booking" : "Trang Đặt Lịch Khám & Spa Trực Tuyến",
                description: isEn
                    ? "Schedule appointments with duty veterinarians with transparent fixed pricing and no upfront deposit."
                    : "Chủ động chọn bác sĩ trực, dịch vụ và khung giờ mong muốn với giá niêm yết minh bạch, không cần đặt cọc.",
                url: "/dat-lich",
                buttonText: isEn ? "Go to Booking Page" : "Đến Trang Đặt Lịch Ngay",
                badge: isEn ? "Booking 24/7" : "Đặt Lịch Trực Tuyến",
            },
        };
    }

    // Check 2: Dẫn đến trang tra cứu lịch hẹn
    if (raw.includes("tra cứu") || raw.includes("lookup") || raw.includes("hủy lịch") || raw.includes("kiểm tra lịch")) {
        return {
            reply: isEn
                ? "Directing you to our Appointment Lookup page! Click below to check your scheduled appointments. 🔍"
                : "Dạ em mời anh/chị sang trang Tra Cứu Lịch Hẹn của ANIMORA để theo dõi hoặc điều chỉnh lịch hẹn nhé ạ! 🔍",
            navCard: {
                title: isEn ? "Appointment Lookup & Management" : "Tra Cứu & Quản Lý Lịch Hẹn Đã Đặt",
                description: isEn
                    ? "Look up appointment status by customer phone number and manage bookings easily."
                    : "Tra cứu bằng số điện thoại người đặt, xem thông tin bác sĩ phụ trách và quản lý lịch hẹn dễ dàng.",
                url: "/tra-cuu",
                buttonText: isEn ? "Go to Lookup Page" : "Đến Trang Tra Cứu",
                badge: isEn ? "Lookup" : "Tra Cứu Lịch Hẹn",
            },
        };
    }

    // Trích xuất từ khóa mục tiêu bằng cách loại bỏ các từ hiệu lệnh chuyển trang
    const stripped = raw
        .replace(/(?:dẫn|chuyển|đưa|đi\s+đến|đi\s+tới|mở|xem|cho\s+tôi\s+xem|take\s+me\s+to|go\s+to|show\s+me|open)\s+(?:tôi|em|mình|khách)?\s*(?:đến|tới|qua|sang)?/gi, " ")
        .replace(/(?:trang|mục|phần|khu\s+vực|chi\s+tiết|sản\s+phẩm|product|page|đi)\s*/gi, " ")
        .trim();

    const isGenericProduct = !stripped || stripped === "thức ăn" || stripped === "đồ ăn" || stripped === "hàng" || stripped === "shop";

    // Check 3: Khách muốn dẫn đến 1 SẢN PHẨM CỤ THỂ
    if (!isGenericProduct && stripped.length >= 2) {
        const allProducts = await prisma.product.findMany({
            where: { isActive: true },
            select: { name: true, slug: true, category: true, price: true, imageUrl: true, shortDescription: true, targetSpecies: true },
        });

        const matchedProduct = allProducts.find(p => {
            const pName = p.name.toLowerCase();
            const pSlug = p.slug.toLowerCase();
            return pName.includes(stripped) || stripped.includes(pName) || pSlug.includes(stripped) ||
                (stripped.includes("royal canin") && pName.includes("royal canin") && (
                    (stripped.includes("mèo") && p.targetSpecies === "CAT") ||
                    (stripped.includes("chó") && p.targetSpecies === "DOG") ||
                    (stripped.includes("recovery") && pSlug.includes("recovery")) ||
                    (stripped.includes("indoor") && pSlug.includes("indoor")) ||
                    (stripped.includes("mini") && pSlug.includes("mini"))
                )) ||
                (stripped.includes("recovery") && pSlug.includes("recovery")) ||
                (stripped.includes("derma") && pSlug.includes("derma")) ||
                (stripped.includes("tai") && pSlug.includes("tai")) ||
                (stripped.includes("sữa tắm") && pSlug.includes("sua-tam"));
        });

        if (matchedProduct) {
            return {
                reply: isEn
                    ? `I found the product **${matchedProduct.name}**! You can view detailed medical benefits and usage instructions below. 🐾`
                    : `Dạ em đã tìm thấy sản phẩm **${matchedProduct.name}**! Em gửi anh/chị lối tắt để mở trang xem chi tiết và công dụng y khoa ngay bên dưới nhé ạ. 🐾`,
                navCard: {
                    title: matchedProduct.name,
                    description: matchedProduct.shortDescription || `Giá niêm yết: ${matchedProduct.price.toLocaleString("vi-VN")}đ • ${matchedProduct.category}`,
                    url: `/san-pham/${matchedProduct.slug}`,
                    buttonText: isEn ? "View Product Details" : "Xem Chi Tiết Sản Phẩm",
                    badge: isEn ? "Official Product" : "Sản Phẩm Chính Hãng",
                    productPrice: matchedProduct.price,
                    imageUrl: matchedProduct.imageUrl,
                },
            };
        }
    }

    // Check 4: Dẫn đến Phân loại Sản phẩm theo Loài / Danh mục (Thức ăn, Sữa tắm, Chó, Mèo)
    const hasDog =
        raw.includes("chó") || raw.includes("cún") || raw.includes("dog") || raw.includes("puppy") ||
        raw.includes("canine") || raw.includes("corgi") || raw.includes("poodle");

    const hasCat =
        raw.includes("mèo") || raw.includes("miu") || raw.includes("cat") || raw.includes("kitten") ||
        raw.includes("kitty") || raw.includes("feline");

    const isBoth =
        (hasDog && hasCat) ||
        raw.includes("cả chó và mèo") ||
        raw.includes("cả chó lẫn mèo") ||
        raw.includes("chó và mèo") ||
        raw.includes("chó lẫn mèo") ||
        raw.includes("chó mèo") ||
        raw.includes("cả hai") ||
        raw.includes("dùng chung") ||
        raw.includes("both");

    const isDog = hasDog && !isBoth;
    const isCat = hasCat && !isBoth;

    const isFood =
        raw.includes("thức ăn") || raw.includes("đồ ăn") || raw.includes("hạt") ||
        raw.includes("pate") || raw.includes("dinh dưỡng") || raw.includes("food");

    const isShampoo =
        raw.includes("sữa tắm") || raw.includes("vệ sinh") || raw.includes("chăm sóc da") ||
        raw.includes("tắm gội") || raw.includes("shampoo") || raw.includes("rửa tai");

    // 4.0. Thức ăn cho CẢ CHÓ VÀ MÈO (Đọc đúng yêu cầu kết hợp cả 2 loài)
    if (isBoth && isFood) {
        const catName = "Thức ăn dinh dưỡng";
        const reply = isEn
            ? `ANIMORA currently carries official premium clinical nutrition for both dogs and cats, including specialized recovery diets:\n\n` +
              `🐶 **For Dogs:**\n` +
              `• **Royal Canin Mini Adult (2kg)**: **440,000 VND**\n` +
              `  - Specialized digestive support & ideal weight maintenance for small breed dogs.\n` +
              `  👉 [View product details](/san-pham/royal-canin-mini-adult-cho-nho)\n\n` +
              `🐱 **For Cats:**\n` +
              `• **Royal Canin Indoor 27 (2kg)**: **485,000 VND**\n` +
              `  - Hairball control & odor reduction for indoor adult cats.\n` +
              `  👉 [View product details](/san-pham/royal-canin-indoor-27-meo-trong-nha)\n\n` +
              `🐶🐱 **Shared Medical Recovery Nutrition (Dogs & Cats):**\n` +
              `• **Royal Canin Recovery Nutrition Pate (195g can)**: **115,000 VND**\n` +
              `  - High energy density, highly palatable for sick or post-op pets.\n` +
              `  👉 [View product details](/san-pham/pate-dinh-duong-phuc-hoi-recovery)\n\n` +
              `📌 *Note: Products are sold directly at ANIMORA pharmacy (128 Nguyen Thi Minh Khai, Dist. 3, HCMC) for optimal clinical storage!*`
            : `Dạ ANIMORA hiện có đầy đủ các dòng thức ăn dinh dưỡng y khoa chuyên sâu cho cả chó và mèo, bao gồm cả sản phẩm dinh dưỡng dùng chung ạ:\n\n` +
              `🐶 **Dành cho Chó:**\n` +
              `• **Hạt Royal Canin Mini Adult (2kg)**: **440.000đ**\n` +
              `  - Dinh dưỡng chuyên biệt hỗ trợ tiêu hóa & duy trì thể trạng lý tưởng cho chó giống nhỏ.\n` +
              `  👉 [Xem chi tiết sản phẩm](/san-pham/royal-canin-mini-adult-cho-nho)\n\n` +
              `🐱 **Dành cho Mèo:**\n` +
              `• **Hạt Royal Canin Indoor 27 (2kg)**: **485.000đ**\n` +
              `  - Giảm mùi phân, kiểm soát búi lông tối ưu cho mèo nuôi trong nhà.\n` +
              `  👉 [Xem chi tiết sản phẩm](/san-pham/royal-canin-indoor-27-meo-trong-nha)\n\n` +
              `🐶🐱 **Dinh dưỡng phục hồi dùng chung Chó & Mèo:**\n` +
              `• **Pate Dinh dưỡng Phục hồi Royal Canin Recovery (Lon 195g)**: **115.000đ**\n` +
              `  - Đậm độ năng lượng cao, kích thích vị giác cho thú cưng ốm, mệt hoặc sau phẫu thuật.\n` +
              `  👉 [Xem chi tiết sản phẩm](/san-pham/pate-dinh-duong-phuc-hoi-recovery)\n\n` +
              `📌 *Lưu ý: Tất cả sản phẩm được bán trực tiếp tại quầy thuốc & cửa hàng ANIMORA (128 Nguyễn Thị Minh Khai, Q.3, TP.HCM) để đảm bảo tiêu chuẩn bảo quản y khoa ạ!*`;

        return {
            reply,
            navCard: {
                title: isEn ? "Food & Clinical Nutrition for Dogs & Cats" : "Thức Ăn Dinh Dưỡng Cho Cả Chó & Mèo",
                description: isEn
                    ? "Full catalog of dry kibbles, nutrition pate, and specialized clinical recovery food for dogs and cats."
                    : "Đầy đủ hạt Royal Canin cho chó, hạt cho mèo và pate phục hồi y khoa dùng chung cho cả chó & mèo.",
                url: `/#san-pham?species=ALL&category=${encodeURIComponent(catName)}`,
                buttonText: isEn ? "View Food for Dogs & Cats" : "👉 Xem Thức Ăn Chó & Mèo Ngay",
                badge: isEn ? "Dogs & Cats • Food" : "Chó & Mèo • Dinh dưỡng y khoa",
                imageUrl: "/images/product-food.jpg",
            },
        };
    }

    // 4.1. Thức ăn cho Chó
    if (isDog && isFood) {
        const catName = "Thức ăn dinh dưỡng";
        const reply = isEn
            ? `ANIMORA provides specialized medical nutrition diets for dogs:\n\n` +
              `🐶 **Nutrition for Dogs:**\n` +
              `• **Royal Canin Mini Adult (2kg)**: **440,000 VND**\n` +
              `  - Specially formulated for small breed adult dogs, supports digestion & coat health.\n` +
              `  👉 [View product details](/san-pham/royal-canin-mini-adult-cho-nho)\n\n` +
              `• **Royal Canin Recovery Pate (195g can)**: **115,000 VND**\n` +
              `  - High energy nutritional recovery for convalescing dogs.\n` +
              `  👉 [View product details](/san-pham/pate-dinh-duong-phuc-hoi-recovery)\n\n` +
              `📌 *Note: Products are sold directly at ANIMORA pharmacy (128 Nguyen Thi Minh Khai, Dist. 3, HCMC) for optimal clinical storage!*`
            : `Dạ ANIMORA hiện có các dòng thức ăn dinh dưỡng y khoa chuyên biệt dành cho chó cưng ạ:\n\n` +
              `🐶 **Thức ăn dinh dưỡng cho Chó:**\n` +
              `• **Hạt Royal Canin Mini Adult (2kg)**: **440.000đ**\n` +
              `  - Dành riêng cho chó giống nhỏ, hỗ trợ tiêu hóa & duy trì cân nặng lý tưởng.\n` +
              `  👉 [Xem chi tiết sản phẩm](/san-pham/royal-canin-mini-adult-cho-nho)\n\n` +
              `• **Pate Dinh dưỡng Phục hồi Royal Canin Recovery (Lon 195g)**: **115.000đ**\n` +
              `  - Hỗ trợ cún hồi phục sức khỏe nhanh chóng khi ốm, mệt hoặc sau phẫu thuật.\n` +
              `  👉 [Xem chi tiết sản phẩm](/san-pham/pate-dinh-duong-phuc-hoi-recovery)\n\n` +
              `📌 *Lưu ý: Sản phẩm được bán trực tiếp tại quầy thuốc & cửa hàng ANIMORA (128 Nguyễn Thị Minh Khai, Q.3, TP.HCM) ạ!*`;

        return {
            reply,
            navCard: {
                title: isEn ? "Dog Food & Clinical Nutrition" : "Khu Vực Thức Ăn Dinh Dưỡng Cho Chó",
                description: isEn
                    ? "Royal Canin Mini Adult, specialized clinical food & recovery pate for dogs."
                    : "Hạt dinh dưỡng Royal Canin Mini Adult, pate phục hồi y khoa & thực phẩm chuyên sâu cho cún.",
                url: `/#san-pham?species=DOG&category=${encodeURIComponent(catName)}`,
                buttonText: isEn ? "View Dog Food Section" : "Xem Thức Ăn Cho Chó Ngay",
                badge: isEn ? "For Dogs • Food" : "Dành cho Chó • Dinh dưỡng y khoa",
                imageUrl: "/images/product-food.jpg",
            },
        };
    }

    // 4.2. Thức ăn cho Mèo
    if (isCat && isFood) {
        const catName = "Thức ăn dinh dưỡng";
        const reply = isEn
            ? `ANIMORA provides specialized medical nutrition diets for cats:\n\n` +
              `🐱 **Nutrition for Cats:**\n` +
              `• **Royal Canin Indoor 27 (2kg)**: **485,000 VND**\n` +
              `  - Specially formulated for indoor adult cats, minimizes stool odor & manages hairballs.\n` +
              `  👉 [View product details](/san-pham/royal-canin-indoor-27-meo-trong-nha)\n\n` +
              `• **Royal Canin Recovery Pate (195g can)**: **115,000 VND**\n` +
              `  - Highly palatable energy booster for weak or picky eating cats.\n` +
              `  👉 [View product details](/san-pham/pate-dinh-duong-phuc-hoi-recovery)\n\n` +
              `📌 *Note: Products are sold directly at ANIMORA pharmacy (128 Nguyen Thi Minh Khai, Dist. 3, HCMC) for optimal clinical storage!*`
            : `Dạ ANIMORA hiện có các dòng thức ăn dinh dưỡng y khoa chuyên sâu dành cho mèo cưng ạ:\n\n` +
              `🐱 **Thức ăn dinh dưỡng cho Mèo:**\n` +
              `• **Hạt Royal Canin Indoor 27 (2kg)**: **485.000đ**\n` +
              `  - Dành riêng cho mèo nuôi trong nhà, giảm mùi phân & ngăn ngừa búi lông đường ruột.\n` +
              `  👉 [Xem chi tiết sản phẩm](/san-pham/royal-canin-indoor-27-meo-trong-nha)\n\n` +
              `• **Pate Dinh dưỡng Phục hồi Royal Canin Recovery (Lon 195g)**: **115.000đ**\n` +
              `  - Kích thích vị giác, hồi sức nhanh cho mèo suy nhược, biếng ăn hoặc sau điều trị.\n` +
              `  👉 [Xem chi tiết sản phẩm](/san-pham/pate-dinh-duong-phuc-hoi-recovery)\n\n` +
              `📌 *Lưu ý: Sản phẩm được bán trực tiếp tại quầy thuốc & cửa hàng ANIMORA (128 Nguyễn Thị Minh Khai, Q.3, TP.HCM) ạ!*`;

        return {
            reply,
            navCard: {
                title: isEn ? "Cat Food & Clinical Nutrition" : "Khu Vực Thức Ăn Dinh Dưỡng Cho Mèo",
                description: isEn
                    ? "Royal Canin Indoor 27, recovery pate & specialized medical diets for cats."
                    : "Hạt dinh dưỡng Royal Canin Indoor 27, pate dinh dưỡng phục hồi & thực phẩm y khoa cho mèo sống trong nhà.",
                url: `/#san-pham?species=CAT&category=${encodeURIComponent(catName)}`,
                buttonText: isEn ? "View Cat Food Section" : "Xem Thức Ăn Cho Mèo Ngay",
                badge: isEn ? "For Cats • Food" : "Dành cho Mèo • Dinh dưỡng y khoa",
                imageUrl: "/images/product-food.jpg",
            },
        };
    }

    // 4.3. Sữa tắm cho CẢ CHÓ VÀ MÈO
    if (isBoth && isShampoo) {
        const catName = "Sữa tắm & Chăm sóc";
        const reply = isEn
            ? `ANIMORA provides genuine veterinary shampoos and ear cleansing solutions suitable for both dogs and cats:\n\n` +
              `🧴 **Medicated Bath & Hygiene (Dogs & Cats):**\n` +
              `• **ANIMORA Derma Oatmeal & Aloe Vera Shampoo (300ml)**: **295,000 VND**\n` +
              `  - Soothes itching, relieves allergic skin, and promotes a soft healthy coat.\n` +
              `  👉 [View product details](/san-pham/sua-tam-duoc-lieu-vet-derma-yen-mach)\n\n` +
              `• **Epi-Otic Non-alcoholic Ear Cleaner (125ml)**: **265,000 VND**\n` +
              `  - Deeply cleans ear wax, antimicrobial defense, prevents otitis externa.\n` +
              `  👉 [View product details](/san-pham/dung-dich-ve-sinh-tai-epi-otic)\n\n` +
              `📌 *Note: Products are sold directly at ANIMORA pharmacy (128 Nguyen Thi Minh Khai, Dist. 3, HCMC)!*`
            : `Dạ ANIMORA cung cấp các dòng sữa tắm dược liệu và dung dịch vệ sinh y khoa an toàn dùng được cho cả chó và mèo ạ:\n\n` +
              `🧴 **Sản phẩm tắm & vệ sinh y khoa (Dùng chung Chó & Mèo):**\n` +
              `• **Sữa tắm Dược liệu Yến mạch & Lô hội ANIMORA Derma (300ml)**: **295.000đ**\n` +
              `  - Giảm ngứa, phục hồi da dị ứng và dưỡng lông mềm mượt chuẩn y khoa.\n` +
              `  👉 [Xem chi tiết sản phẩm](/san-pham/sua-tam-duoc-lieu-vet-derma-yen-mach)\n\n` +
              `• **Dung dịch Vệ sinh Tai không cồn Epi-Otic (125ml)**: **265.000đ**\n` +
              `  - Làm sạch sâu rỉ tai, kháng khuẩn & ngăn ngừa viêm tai ngoài hiệu quả.\n` +
              `  👉 [Xem chi tiết sản phẩm](/san-pham/dung-dich-ve-sinh-tai-epi-otic)\n\n` +
              `📌 *Lưu ý: Sản phẩm được bán trực tiếp tại quầy 128 Nguyễn Thị Minh Khai để đảm bảo nguồn gốc và bảo quản tối ưu ạ!*`;

        return {
            reply,
            navCard: {
                title: isEn ? "Medicated Shampoos & Care for Dogs & Cats" : "Sữa Tắm & Chăm Sóc Cho Cả Chó & Mèo",
                description: isEn
                    ? "Veterinary medicated oatmeal shampoo, gentle ear cleaner & grooming supplies for dogs and cats."
                    : "Sữa tắm dược liệu yến mạch, dung dịch vệ sinh tai chuyên dụng & phụ kiện chăm sóc da lông.",
                url: `/#san-pham?species=ALL&category=${encodeURIComponent(catName)}`,
                buttonText: isEn ? "View Shampoos for Dogs & Cats" : "👉 Xem Sữa Tắm Chó & Mèo Ngay",
                badge: isEn ? "Dogs & Cats • Hygiene" : "Chó & Mèo • Vệ sinh y khoa",
                imageUrl: "/images/product-care.jpg",
            },
        };
    }

    // 4.4. Sữa tắm cho Chó
    if (isDog && isShampoo) {
        const catName = "Sữa tắm & Chăm sóc";
        return {
            reply: isEn
                ? "Directing you to our **Medicated Shampoos & Care for Dogs** section below! 🐾"
                : "Dạ em dẫn anh/chị đến khu vực **Sữa Tắm & Vệ Sinh Chăm Sóc Cho Chó** ngay bên dưới nhé ạ! 🐾",
            navCard: {
                title: isEn ? "Dog Shampoos & Grooming Supplies" : "Sữa Tắm & Vệ Sinh Chăm Sóc Cho Chó",
                description: isEn
                    ? "Oatmeal and aloe medicated shampoos, ear cleaning solutions & grooming supplies for dogs."
                    : "Sữa tắm dược liệu yến mạch ANIMORA Derma, dung dịch vệ sinh tai & phụ kiện chăm sóc da lông cho cún.",
                url: `/#san-pham?species=DOG&category=${encodeURIComponent(catName)}`,
                buttonText: isEn ? "View Dog Shampoos" : "Xem Sữa Tắm Cho Chó Ngay",
                badge: isEn ? "For Dogs • Grooming" : "Dành cho Chó • Sữa tắm & Chăm sóc",
                imageUrl: "/images/product-care.jpg",
            },
        };
    }

    // 4.5. Sữa tắm cho Mèo
    if (isCat && isShampoo) {
        const catName = "Sữa tắm & Chăm sóc";
        return {
            reply: isEn
                ? "Directing you to our **Medicated Shampoos & Care for Cats** section below! 🐾"
                : "Dạ em dẫn anh/chị đến khu vực **Sữa Tắm & Vệ Sinh Chăm Sóc Cho Mèo** ngay bên dưới nhé ạ! 🐾",
            navCard: {
                title: isEn ? "Cat Shampoos & Grooming Supplies" : "Sữa Tắm & Vệ Sinh Chăm Sóc Cho Mèo",
                description: isEn
                    ? "Gentle soothing shampoos, ear cleaning solutions & coat care for cats."
                    : "Sữa tắm dịu nhẹ, dung dịch vệ sinh tai chuyên dụng & sản phẩm chăm sóc lông da cho mèo.",
                url: `/#san-pham?species=CAT&category=${encodeURIComponent(catName)}`,
                buttonText: isEn ? "View Cat Shampoos" : "Xem Sữa Tắm Cho Mèo Ngay",
                badge: isEn ? "For Cats • Grooming" : "Dành cho Mèo • Sữa tắm & Chăm sóc",
                imageUrl: "/images/product-care.jpg",
            },
        };
    }

    // 4.6. Toàn bộ Sản phẩm cho CẢ CHÓ VÀ MÈO
    if (isBoth) {
        const reply = isEn
            ? `ANIMORA carries a complete range of veterinary clinical nutrition, medicated care products & accessories for both dogs and cats:\n\n` +
              `🐾 **Featured Products at ANIMORA:**\n` +
              `• **Food & Nutrition**: Royal Canin Mini Adult (Dogs), Royal Canin Indoor 27 (Cats), Royal Canin Recovery Pate (Shared Dogs & Cats)\n` +
              `• **Medicated Care**: ANIMORA Derma Oatmeal Shampoo, Epi-Otic Ear Cleaner\n` +
              `• **Accessories**: Gentle De-shedding Protection Grooming Brush\n\n` +
              `Click the card below to explore the entire catalog with filters for both species! 🐾`
            : `Dạ tại quầy ANIMORA có đầy đủ các sản phẩm y tế và dinh dưỡng cho cả chó và mèo, từ thức ăn hạt, pate dinh dưỡng đến sữa tắm dược liệu và dung dịch vệ sinh chuyên dụng ạ:\n\n` +
              `🐾 **Sản phẩm tiêu biểu tại phòng khám:**\n` +
              `• **Thức ăn & Dinh dưỡng**: Hạt Royal Canin Mini Adult (Chó), Hạt Royal Canin Indoor 27 (Mèo), Pate phục hồi Recovery (Chó & Mèo)\n` +
              `• **Sữa tắm & Vệ sinh**: Sữa tắm dược liệu Derma, Dung dịch rửa tai Epi-Otic\n` +
              `• **Phụ kiện y tế**: Lược chải gỡ rối bảo vệ da\n\n` +
              `Em gửi anh/chị lối tắt đến toàn bộ danh mục sản phẩm bên dưới để tiện tham khảo chi tiết nhé ạ! 🐾`;

        return {
            reply,
            navCard: {
                title: isEn ? "All Products for Dogs & Cats" : "Toàn Bộ Sản Phẩm Dành Cho Chó & Mèo",
                description: isEn
                    ? "Full range of prescription food, medicated shampoos & veterinary care supplies for dogs and cats."
                    : "Đầy đủ thức ăn dinh dưỡng, sữa tắm dược liệu & sản phẩm y khoa chính hãng cho cả chó và mèo.",
                url: "/#san-pham?species=ALL",
                buttonText: isEn ? "View All Products" : "👉 Xem Toàn Bộ Sản Phẩm Ngay",
                badge: isEn ? "Dogs & Cats" : "Cả Chó & Mèo",
                imageUrl: "/images/product-food.jpg",
            },
        };
    }

    // 4.7. Toàn bộ Sản phẩm cho Chó
    if (isDog && (raw.includes("sản phẩm") || raw.includes("đồ") || raw.includes("chăm sóc"))) {
        return {
            reply: isEn
                ? "Directing you to our **Dog Products** section below! 🐾"
                : "Dạ em dẫn anh/chị đến khu vực **Sản Phẩm Dành Cho Chó** tại quầy ANIMORA ngay đây ạ! 🐾",
            navCard: {
                title: isEn ? "All Products for Dogs" : "Toàn Bộ Sản Phẩm Dành Cho Chó",
                description: isEn
                    ? "Full range of prescription food, medicated shampoos & veterinary care supplies for dogs."
                    : "Đầy đủ thức ăn dinh dưỡng, sữa tắm dược liệu & sản phẩm y khoa chính hãng cho cún.",
                url: "/#san-pham?species=DOG",
                buttonText: isEn ? "View Dog Products" : "Xem Sản Phẩm Cho Chó",
                badge: isEn ? "For Dogs" : "Dành cho Chó",
                imageUrl: "/images/product-food.jpg",
            },
        };
    }

    // 4.8. Toàn bộ Sản phẩm cho Mèo
    if (isCat && (raw.includes("sản phẩm") || raw.includes("đồ") || raw.includes("chăm sóc"))) {
        return {
            reply: isEn
                ? "Directing you to our **Cat Products** section below! 🐾"
                : "Dạ em dẫn anh/chị đến khu vực **Sản Phẩm Dành Cho Mèo** tại quầy ANIMORA ngay đây ạ! 🐾",
            navCard: {
                title: isEn ? "All Products for Cats" : "Toàn Bộ Sản Phẩm Dành Cho Mèo",
                description: isEn
                    ? "Full range of prescription food, recovery pate & veterinary care supplies for cats."
                    : "Đầy đủ thức ăn dinh dưỡng, pate phục hồi & sản phẩm chăm sóc y khoa chính hãng cho mèo.",
                url: "/#san-pham?species=CAT",
                buttonText: isEn ? "View Cat Products" : "Xem Sản Phẩm Cho Mèo",
                badge: isEn ? "For Cats" : "Dành cho Mèo",
                imageUrl: "/images/product-food.jpg",
            },
        };
    }

    // 4.9. Thức ăn nói chung (chưa phân loài)
    if (isFood) {
        const catName = "Thức ăn dinh dưỡng";
        return {
            reply: isEn
                ? "Directing you to ANIMORA's **Pet Food & Nutrition** section below! 🐾"
                : "Dạ em dẫn anh/chị đến Khu Vực Thức Ăn & Dinh Dưỡng Thú Cưng tại quầy ANIMORA ngay đây ạ! 🐾",
            navCard: {
                title: isEn ? "ANIMORA Pet Food & Clinical Nutrition" : "Khu Vực Thức Ăn & Dinh Dưỡng Thú Cưng",
                description: isEn
                    ? "Genuine Royal Canin kibbles, medical recovery pate & clinical nutrition for dogs and cats."
                    : "Hạt dinh dưỡng Royal Canin, pate phục hồi y khoa & thực phẩm chức năng chính hãng cho chó và mèo.",
                url: `/#san-pham?category=${encodeURIComponent(catName)}`,
                buttonText: isEn ? "View Pet Food Section" : "Xem Danh Mục Thức Ăn",
                badge: isEn ? "Food & Nutrition" : "Thức ăn dinh dưỡng",
                imageUrl: "/images/product-food.jpg",
            },
        };
    }

    // 4.10. Sữa tắm nói chung (chưa phân loài)
    if (isShampoo) {
        const catName = "Sữa tắm & Chăm sóc";
        return {
            reply: isEn
                ? "Directing you to ANIMORA's **Medicated Shampoos & Care** section below! 🐾"
                : "Dạ em dẫn anh/chị đến Khu Vực Sữa Tắm & Vệ Sinh Chăm Sóc của ANIMORA ngay đây ạ! 🐾",
            navCard: {
                title: isEn ? "ANIMORA Medicated Shampoos & Care" : "Khu Vực Sữa Tắm & Vệ Sinh Chăm Sóc",
                description: isEn
                    ? "Veterinary medicated shampoos, ear cleaning solutions & grooming supplies for dogs and cats."
                    : "Sữa tắm dược liệu, dung dịch vệ sinh tai & phụ kiện chăm sóc da lông chuẩn y khoa.",
                url: `/#san-pham?category=${encodeURIComponent(catName)}`,
                buttonText: isEn ? "View Shampoos & Care" : "Xem Sữa Tắm & Chăm Sóc",
                badge: isEn ? "Bath & Care" : "Sữa tắm & Chăm sóc",
                imageUrl: "/images/product-care.jpg",
            },
        };
    }

    // 4.11. Dẫn đến Khu vực Sản phẩm / Cửa hàng chung
    if (raw.includes("sản phẩm") || raw.includes("cửa hàng") || raw.includes("shop") || raw.includes("store") || raw.includes("product")) {
        return {
            reply: isEn
                ? "Directing you to ANIMORA's Pet Shop & Nutrition section! You can browse all available medical food and supplies below. 🐾"
                : "Dạ em dẫn anh/chị đến Khu Vực Sản Phẩm & Thức Ăn Dinh Dưỡng của ANIMORA ngay đây ạ! Anh/chị bấm nút bên dưới để xem toàn bộ danh mục nhé ạ. 🐾",
            navCard: {
                title: isEn ? "ANIMORA Pet Shop & Pharmacy" : "Khu Vực Sản Phẩm & Dinh Dưỡng Thú Cưng",
                description: isEn
                    ? "Medical prescription nutrition, recovery pate, medicated shampoos & genuine pet healthcare supplies."
                    : "Hạt dinh dưỡng chuyên sâu, pate phục hồi y khoa, sữa tắm dược liệu & phụ kiện chính hãng.",
                url: "/#san-pham",
                buttonText: isEn ? "Go to Products Gallery" : "Đến Khu Vực Sản Phẩm",
                badge: isEn ? "Shop & Pharmacy" : "Cửa Hàng & Nhà Thuốc",
                imageUrl: "/images/product-food.jpg",
            },
        };
    }

    // Check 5: Dẫn đến Trang Dịch vụ / Bảng giá / Dịch vụ cụ thể
    if (raw.includes("dịch vụ") || raw.includes("bảng giá") || raw.includes("service") || raw.includes("pricing") || raw.includes("tiêm") || raw.includes("cạo vôi") || raw.includes("spa") || raw.includes("khám")) {
        const srv = await findServiceByNameOrSlug(stripped || raw);
        if (srv && stripped.length >= 3 && !raw.includes("trang") && !raw.includes("bảng giá")) {
            return {
                reply: isEn
                    ? `Here is the service **${srv.name}**! You can explore the full description and clinical process below. 🩺`
                    : `Dạ em đã tìm thấy dịch vụ **${srv.name}**! Em gửi anh/chị lối tắt để khám phá quy trình y khoa và bảng giá chi tiết ngay bên dưới nhé ạ. 🩺`,
                navCard: {
                    title: srv.name,
                    description: `Giá niêm yết: ${srv.price.toLocaleString("vi-VN")}đ • Thời lượng chuẩn y khoa: ~${srv.durationMinutes} phút`,
                    url: "/#dich-vu",
                    buttonText: isEn ? "Explore Services & Booking" : "Xem Chi Tiết Dịch Vụ",
                    badge: isEn ? "Clinic Service" : "Dịch Vụ Y Khoa",
                },
            };
        }

        return {
            reply: isEn
                ? "Directing you to our Services and Pricing section! Click below to explore our medical packages. 🩺"
                : "Dạ em mời anh/chị tham khảo toàn bộ Bảng giá và các Gói dịch vụ y khoa - spa chăm sóc thú cưng của ANIMORA ngay bên dưới nhé ạ! 🩺",
            navCard: {
                title: isEn ? "ANIMORA Veterinary Services & Pricing" : "Bảng Giá Dịch Vụ Y Khoa & Spa Chuyên Sâu",
                description: isEn
                    ? "General checkup, 7-in-1 vaccination, ultrasonic dental scaling, abdominal ultrasound, safe surgery & spa."
                    : "Khám lâm sàng, tiêm phòng vắc-xin, cạo vôi răng siêu âm, siêu âm ổ bụng & spa tắm vệ sinh chuẩn y khoa.",
                url: "/#dich-vu",
                buttonText: isEn ? "View Services & Pricing" : "Xem Bảng Giá Dịch Vụ",
                badge: isEn ? "Clinic Services" : "Dịch Vụ Phòng Khám",
            },
        };
    }

    return null;
}

// XỬ LÝ HỘI THOẠI ĐA LƯỢT THÔNG MINH (MULTI-TURN DIALOGUE MANAGER)
async function handleMultiTurnBooking(
    incomingDraft: BookingDraft,
    trimmedMsg: string,
    history: Array<{ role: string; content: string }> = []
) {
    const lastAssistant = [...history].reverse().find(h => h.role === "assistant")?.content || "";
    const lower = trimmedMsg.toLowerCase();

    // 0. Phát hiện ngôn ngữ
    const lang = detectLanguage(trimmedMsg, incomingDraft.language);
    const isEn = lang === "en";

    // 0.5. XỬ LÝ ĐIỀU HƯỚNG / DẪN ĐƯỜNG TRỰC TIẾP (Navigation Intent)
    const navResult = await handleNavigationIntent(trimmedMsg, isEn);
    if (navResult) {
        return {
            reply: navResult.reply,
            navCard: navResult.navCard,
            prefillBooking: null,
            updatedDraft: incomingDraft,
            isComplete: false,
        };
    }

    // 1. TÌM KIẾM THỨC ĂN, SẢN PHẨM & DỊCH VỤ (Search Catalog)
    const isSearchQuery =
        lower.includes("thức ăn") || lower.includes("hạt") || lower.includes("pate") ||
        lower.includes("sữa tắm") || lower.includes("có bán") || lower.includes("tìm") ||
        lower.includes("mua") || lower.includes("sản phẩm") || lower.includes("ve rận") ||
        lower.includes("phụ kiện") || lower.includes("food") || lower.includes("buy") ||
        lower.includes("product") || (lower.includes("dịch vụ") && !lower.includes("đặt lịch"));

    if (isSearchQuery) {
        const catalog = await executeSearchCatalog(trimmedMsg);
        let reply = "";
        let navCard: NavCardInfo | null = null;

        if (catalog.products.length > 0) {
            const firstP = catalog.products[0];
            navCard = {
                title: firstP.name,
                description: firstP.shortDescription || `Giá niêm yết: ${firstP.price.toLocaleString("vi-VN")}đ • ${firstP.category}`,
                url: `/san-pham/${firstP.slug}`,
                buttonText: isEn ? "View Product Details" : "Xem Chi Tiết Sản Phẩm",
                badge: isEn ? "Official Product" : "Sản Phẩm Chính Hãng",
                productPrice: firstP.price,
                imageUrl: firstP.imageUrl,
            };
        } else if (catalog.services.length > 0) {
            const firstS = catalog.services[0];
            navCard = {
                title: firstS.name,
                description: `Giá niêm yết: ${firstS.price.toLocaleString("vi-VN")}đ • Thời lượng chuẩn y khoa: ~${firstS.durationMinutes} phút`,
                url: "/#dich-vu",
                buttonText: isEn ? "Explore Services & Booking" : "Xem Chi Tiết Dịch Vụ",
                badge: isEn ? "Clinic Service" : "Dịch Vụ Y Khoa",
            };
        }

        if (isEn) {
            if (catalog.products.length > 0) {
                reply += `🐾 **ANIMORA PHARMACY & PET SHOP PRODUCTS:**\n`;
                reply += catalog.products.map(p => {
                    const speciesNote = p.targetSpecies === "CAT" ? "(For Cats)" : p.targetSpecies === "DOG" ? "(For Dogs)" : "(Dogs & Cats)";
                    return `• **${p.name}**\n  - Official price: **${p.price.toLocaleString("vi-VN")} VND** ${speciesNote}\n  - Category: ${p.category}\n  👉 [View product details](/san-pham/${p.slug})`;
                }).join("\n\n");
                reply += `\n\n📌 *Note: Products are sold directly at ANIMORA store (128 Nguyen Thi Minh Khai, Dist. 3, HCMC) to guarantee medical storage standards!*`;
            }
            if (catalog.services.length > 0) {
                if (reply) reply += `\n\n---\n`;
                reply += `🩺 **SUITABLE CLINIC SERVICES:**\n`;
                reply += catalog.services.map(s => `• **${s.name}**: **${s.price.toLocaleString("vi-VN")} VND** (~${s.durationMinutes} mins)`).join("\n");
                reply += `\n\nWould you like me to prefill a booking form for this service?`;
            }
            if (!reply) {
                reply = `I could not find exact products or services matching "${trimmedMsg}". Please contact hotline 028 3890 2468 or visit 128 Nguyen Thi Minh Khai for direct assistance!`;
            }
        } else {
            if (catalog.products.length > 0) {
                reply += `🐾 **SẢN PHẨM & THỨC ĂN TẠI ANIMORA:**\n`;
                reply += catalog.products.map(p => {
                    const speciesNote = p.targetSpecies === "CAT" ? "(Cho Mèo)" : p.targetSpecies === "DOG" ? "(Cho Chó)" : "(Chó & Mèo)";
                    return `• **${p.name}**\n  - Giá niêm yết: **${p.price.toLocaleString("vi-VN")}đ** ${speciesNote}\n  - Danh mục: ${p.category}\n  👉 [Xem chi tiết sản phẩm](/san-pham/${p.slug})`;
                }).join("\n\n");
                reply += `\n\n📌 *Lưu ý: Sản phẩm được bán trực tiếp tại quầy thuốc & cửa hàng ANIMORA (128 Nguyễn Thị Minh Khai, Q.3, TP.HCM) để đảm bảo chất lượng và bảo quản y khoa ạ!*`;
            }
            if (catalog.services.length > 0) {
                if (reply) reply += `\n\n---\n`;
                reply += `🩺 **DỊCH VỤ PHÒNG KHÁM PHÙ HỢP:**\n`;
                reply += catalog.services.map(s => `• **${s.name}**: **${s.price.toLocaleString("vi-VN")}đ** (Thời lượng: ~${s.durationMinutes} phút)`).join("\n");
                reply += `\n\nAnh/chị có muốn em hỗ trợ điền phiếu đặt lịch cho bé trải nghiệm dịch vụ này luôn không ạ?`;
            }
            if (!reply) {
                reply = `Dạ hiện em chưa tìm thấy sản phẩm hoặc dịch vụ khớp chính xác với từ khóa "${trimmedMsg}". Anh/chị có thể liên hệ hotline 028 3890 2468 hoặc ghé trực tiếp quầy 128 Nguyễn Thị Minh Khai để được dược sĩ hỗ trợ trực tiếp nhé ạ!`;
            }
        }
        return { reply, navCard, prefillBooking: null, updatedDraft: incomingDraft, isComplete: false };
    }

    // 2. TRÍCH XUẤT THÔNG TIN ĐẶT LỊCH THÔNG MINH
    const draft = extractBookingSlots(trimmedMsg, incomingDraft, lastAssistant);
    draft.language = isEn ? "en" : "vi";

    const prevHadName = Boolean(incomingDraft.customerName);
    const prevHadPhone = Boolean(incomingDraft.customerPhone);
    const prevHadPet = Boolean(incomingDraft.petName);
    const prevHadService = Boolean(incomingDraft.serviceSlugOrName);
    const prevHadDate = Boolean(incomingDraft.bookingDate);
    const prevHadTime = Boolean(incomingDraft.startTime);

    const hasName = Boolean(draft.customerName);
    const hasPhone = Boolean(draft.customerPhone);
    const hasPet = Boolean(draft.petName);
    const hasService = Boolean(draft.serviceSlugOrName);
    const hasDate = Boolean(draft.bookingDate);
    const hasTime = Boolean(draft.startTime);

    if (!draft.petSpecies) draft.petSpecies = "DOG";

    // 3. KIỂM TRA TÍNH KHẢ DỤNG CỦA KHUNG GIỜ KHI KHÁCH ĐÃ CUNG CẤP NGÀY VÀ GIỜ
    let slotUnavailableReason: string | null = null;
    let alternativeSlots: string[] = [];

    if (hasDate && hasTime) {
        const timeMin = timeToMinutes(draft.startTime!);
        const OPEN_MIN = 7 * 60; // 07:00
        const LAST_SLOT_MIN = 19 * 60 + 30; // 19:30

        if (timeMin < OPEN_MIN || timeMin > LAST_SLOT_MIN) {
            draft.isTimeSlotAvailable = false;
            slotUnavailableReason = isEn
                ? `ANIMORA clinic is open daily from 07:00 to 20:00 (appointments accepted between 07:00 and 19:30), so **${draft.startTime}** is outside our operational hours.`
                : `Phòng khám ANIMORA mở cửa nhận lịch hẹn từ 07:00 đến 19:30 hàng ngày, nên khung giờ **${draft.startTime}** nằm ngoài giờ nhận khách ạ.`;
        } else {
            const todayStr = getTodayDateStr();
            const now = new Date();
            const currentMin = now.getHours() * 60 + now.getMinutes();

            if (draft.bookingDate === todayStr && timeMin <= currentMin) {
                draft.isTimeSlotAvailable = false;
                slotUnavailableReason = isEn
                    ? `The time slot **${draft.startTime}** for today has already passed.`
                    : `Khung giờ **${draft.startTime}** hôm nay đã trôi qua rồi ạ.`;
            } else {
                const totalDuration = (draft.selectedServices?.length || 1) * 30;
                const dayAvail = await computeDayAvailability({
                    date: draft.bookingDate!,
                    durationMinutes: totalDuration,
                });

                const matchedSlot = dayAvail.slots.find(s => s.time === draft.startTime);
                if (!matchedSlot || !matchedSlot.available) {
                    draft.isTimeSlotAvailable = false;
                    if (timeMin >= 12 * 60 && timeMin < 13 * 60 + 30 && dayAvail.lunchBreakEnabled) {
                        slotUnavailableReason = isEn
                            ? `The slot **${draft.startTime}** falls within our doctors' lunch break (12:00 – 13:30).`
                            : `Khung giờ **${draft.startTime}** trùng vào thời gian nghỉ trưa của các bác sĩ (12:00 – 13:30) ạ.`;
                    } else {
                        slotUnavailableReason = isEn
                            ? `At **${draft.startTime}** on ${draft.bookingDate}, all duty veterinarians are fully booked or in prioritized surgery.`
                            : `Vào lúc **${draft.startTime}** ngày ${draft.bookingDate}, các bác sĩ trực chuyên khoa đã kín lịch hẹn hoặc đang có ca phẫu thuật ưu tiên ạ.`;
                    }

                    alternativeSlots = dayAvail.slots
                        .filter(s => s.available && (draft.bookingDate !== todayStr || timeToMinutes(s.time) > currentMin))
                        .slice(0, 3)
                        .map(s => s.time);
                } else {
                    draft.isTimeSlotAvailable = true;
                    slotUnavailableReason = null;
                }
            }
        }
    }

    // 4. KỊCH BẢN ĐÃ ĐẦY ĐỦ THÔNG TIN VÀ KHUNG GIỜ HỢP LỆ -> CHUYỂN HƯỚNG
    if (hasName && hasPhone && hasPet && hasService && hasDate && hasTime && draft.isTimeSlotAvailable) {
        const srv = await findServiceByNameOrSlug(draft.serviceSlugOrName!);
        const prefillRes = await executeFillAndRedirectToBooking({
            customerName: draft.customerName!,
            customerPhone: draft.customerPhone!,
            petName: draft.petName!,
            petSpecies: draft.petSpecies || "DOG",
            serviceSlugOrName: srv ? srv.slug : "kham-lam-sang-tong-quat",
            selectedServices: draft.selectedServices,
            bookingDate: draft.bookingDate,
            startTime: draft.startTime,
            notes: draft.notes || (draft.selectedServices && draft.selectedServices.length > 1
                ? `Yêu cầu kết hợp các dịch vụ: ${draft.serviceName}`
                : undefined),
        });

        const speciesText = draft.petSpecies === "CAT"
            ? (isEn ? "cat" : "mèo")
            : (isEn ? "dog" : "cún");

        const reply = isEn
            ? `Wonderful! I have scheduled an appointment for you (**${draft.customerName}**) and your ${speciesText} **${draft.petName}** (service: ${prefillRes.serviceName}) at **${draft.startTime}** on **${draft.bookingDate}**.\n\nAutomatically redirecting you to the Booking page to confirm now! 🚀`
            : `Dạ tuyệt vời! Em đã điền sẵn 100% phiếu hẹn cho anh/chị **${draft.customerName}** và bé ${speciesText} **${draft.petName}** (dịch vụ: ${prefillRes.serviceName}) vào lúc **${draft.startTime}** ngày **${draft.bookingDate}** rồi ạ.\n\nĐang tự động chuyển hướng anh/chị sang trang Đặt Lịch để xác nhận ngay nhé! 🚀`;

        return {
            reply,
            prefillBooking: prefillRes,
            updatedDraft: draft,
            isComplete: true,
        };
    }

    // 5. NẾU GIỜ ĐÃ CHỌN KHÔNG KHẢ DỤNG -> GIẢI THÍCH VÀ ĐƯA GỢI Ý GIỜ TRỐNG
    if (slotUnavailableReason) {
        let reply = "";
        if (isEn) {
            reply = `Apologies: ${slotUnavailableReason}\n\n`;
            if (alternativeSlots.length > 0) {
                reply += `👉 Would you like to select one of the nearest available slots on that day: **${alternativeSlots.join(", ")}**?\nOr please suggest another time that works best for you!`;
            } else {
                reply += `Please let me know another date or time so I can verify and assist you further!`;
            }
        } else {
            reply = `Dạ tiếc quá ạ: ${slotUnavailableReason}\n\n`;
            if (alternativeSlots.length > 0) {
                reply += `👉 Anh/chị có thể dời sang các khung giờ còn trống gần nhất như **${alternativeSlots.join(", ")}** cùng ngày được không ạ?\nHoặc anh/chị cứ nhắn khung giờ khác tiện nhất để em kiểm tra ngay nhé!`;
            } else {
                reply += `Anh/chị cho em xin một ngày hoặc khung giờ khác để em kiểm tra và hỗ trợ tiếp nhé ạ!`;
            }
        }
        return {
            reply,
            prefillBooking: null,
            updatedDraft: draft,
            isComplete: false,
        };
    }

    // 6. KỊCH BẢN KHÁCH NHẬP NHƯNG KHÔNG NHẬN DIỆN ĐƯỢC THÔNG TIN MỚI
    const gainedNewField =
        (!prevHadName && hasName) ||
        (!prevHadPhone && hasPhone) ||
        (!prevHadPet && hasPet) ||
        (!prevHadService && hasService) ||
        (!prevHadDate && hasDate) ||
        (!prevHadTime && hasTime);

    const updatedField =
        (hasPhone && draft.customerPhone !== incomingDraft.customerPhone) ||
        (hasName && draft.customerName !== incomingDraft.customerName) ||
        (hasPet && draft.petName !== incomingDraft.petName) ||
        (hasService && draft.serviceSlugOrName !== incomingDraft.serviceSlugOrName) ||
        (hasDate && draft.bookingDate !== incomingDraft.bookingDate) ||
        (hasTime && draft.startTime !== incomingDraft.startTime);

    const hasProgress = gainedNewField || updatedField;

    if (incomingDraft.hasBookingIntent && !hasProgress && !lower.includes("giá") && !lower.includes("bao nhiêu") && !lower.includes("price") && !lower.includes("cost")) {
        const missingPrompt: string[] = [];
        if (!hasName) missingPrompt.push(isEn ? "Your full name (e.g. John Doe)" : "Họ tên người đặt (Ví dụ: Nguyễn Văn A)");
        if (!hasPhone) missingPrompt.push(isEn ? "Contact phone number (e.g. 0909xxxxxx)" : "Số điện thoại liên hệ (Ví dụ: 0909xxxxxx)");
        if (!hasPet) missingPrompt.push(isEn ? "Pet's name and Dog or Cat (e.g. Dog Max, Cat Luna)" : "Tên bé cưng và bé là Chó hay Mèo (Ví dụ: Bé cún Bơ, Mèo Miu)");
        if (!hasService) missingPrompt.push(isEn ? "Service required (Checkup, Vaccination, Grooming Spa...)" : "Dịch vụ cần khám hoặc chăm sóc (Ví dụ: Khám bệnh, Tiêm phòng, Tắm spa)");
        if (!hasDate || !hasTime) missingPrompt.push(isEn ? "Desired date and time (e.g. tomorrow at 10am)" : "Ngày và khung giờ hẹn mong muốn (Ví dụ: ngày mai lúc 10h)");

        let currentKnown = "";
        const knownParts: string[] = [];
        if (hasName) knownParts.push(isEn ? `Name: **${draft.customerName}**` : `Họ tên: **${draft.customerName}**`);
        if (hasPhone) knownParts.push(isEn ? `Phone: **${draft.customerPhone}**` : `SĐT: **${draft.customerPhone}**`);
        if (hasPet) knownParts.push(isEn ? `Pet: **${draft.petName}** (${draft.petSpecies === "CAT" ? "Cat" : "Dog"})` : `Bé cưng: **${draft.petName}** (${draft.petSpecies === "CAT" ? "Mèo" : "Chó"})`);
        if (hasService) knownParts.push(isEn ? `Service: **${draft.serviceName || draft.serviceSlugOrName}**` : `Dịch vụ: **${draft.serviceName || draft.serviceSlugOrName}**`);
        if (hasDate) knownParts.push(isEn ? `Date: **${draft.bookingDate}**` : `Ngày: **${draft.bookingDate}**`);

        if (knownParts.length > 0) {
            currentKnown = isEn
                ? `\n\n📋 *Recognized details:* ${knownParts.join(" • ")}.`
                : `\n\n📋 *Thông tin em đã ghi nhận được:* ${knownParts.join(" • ")}.`;
        }

        const reply = isEn
            ? `I could not recognize valid information from your message *"${trimmedMsg}"*. Please check and send again! 🐾${currentKnown}\n\n👉 *Please provide:*\n${missingPrompt.map((m, i) => `${i + 1}. ${m}`).join("\n")}`
            : `Dạ em chưa nhận diện được thông tin hợp lệ trong tin nhắn *"${trimmedMsg}"* của anh/chị. Anh/chị vui lòng kiểm tra và nhập lại giúp em nhé! 🐾${currentKnown}\n\n👉 *Anh/chị vui lòng gửi lại giúp em:*\n${missingPrompt.map((m, i) => `${i + 1}. ${m}`).join("\n")}`;

        return {
            reply,
            prefillBooking: null,
            updatedDraft: draft,
            isComplete: false,
        };
    }

    // 7. CÂU HỎI VỀ BẢNG GIÁ (VI & EN)
    if (lower.includes("giá") || lower.includes("bao nhiêu") || lower.includes("price") || lower.includes("cost")) {
        let priceReply = isEn
            ? "Official fixed pricing at ANIMORA:\n• General Clinical Checkup: 150,000 VND\n• 7-in-1 Vaccination: 260,000 VND\n• Ultrasonic Dental Scaling: 650,000 VND\n• Full Bath & Grooming: 220,000 VND\n• Safe Spay/Neuter: from 800,000 VND."
            : "Dạ bảng giá cố định tại ANIMORA:\n• Khám lâm sàng tổng quát: 150.000đ\n• Tiêm vắc-xin 7 bệnh: 260.000đ\n• Cạo vôi răng siêu âm: 650.000đ\n• Tắm vệ sinh toàn diện: 220.000đ\n• Triệt sản an toàn: từ 800.000đ.";

        if (hasName) {
            priceReply += isEn
                ? `\n\n${draft.customerName}, please let me know your preferred date & time to proceed with booking!`
                : `\n\nAnh/chị ${draft.customerName} cho em xin thêm ngày và giờ mong muốn để em hoàn tất phiếu hẹn luôn nhé!`;
        } else {
            priceReply += isEn
                ? "\nPlease provide your pet's name, your phone number, and preferred appointment time to prefill your booking form!"
                : "\n\nAnh/chị gửi tên bé, số điện thoại và giờ mong muốn, em điền sẵn phiếu đưa anh/chị sang trang đặt lịch ngay nhé!";
        }
        return { reply: priceReply, prefillBooking: null, updatedDraft: draft, isComplete: false };
    }

    // 8. TỰ ĐỘNG TỔNG HỢP VÀ HỎI THÔNG TIN CÒN THIẾU
    let greeting = isEn ? "Hello!" : "Dạ em chào anh/chị!";
    if (hasName) {
        greeting = isEn ? `Hello **${draft.customerName}**!` : `Dạ em chào anh/chị **${draft.customerName}** ạ!`;
    }

    const missingList: string[] = [];
    if (!hasName) missingList.push(isEn ? "Your full name (e.g. John Doe)" : "Họ tên của anh/chị (Ví dụ: Nguyễn Văn A)");
    if (!hasPhone) missingList.push(isEn ? "Contact phone number (e.g. 0909xxxxxx)" : "Số điện thoại liên hệ (Ví dụ: 0909xxxxxx)");
    if (!hasPet) missingList.push(isEn ? "Pet's name and whether it is a Dog or Cat (e.g. Dog Max, Cat Luna)" : "Tên bé cưng và bé là Chó hay Mèo (Ví dụ: Bé cún Bơ, Mèo Miu)");
    if (!hasService) missingList.push(isEn ? "Service required (General Checkup, Vaccination, Grooming Spa, Dental Scaling...)" : "Dịch vụ cần khám hoặc chăm sóc (Khám bệnh, Tiêm phòng, Tắm spa...)");
    if (!hasDate || !hasTime) {
        missingList.push(isEn
            ? "Preferred appointment date and time (e.g. tomorrow at 10am - Open daily 07:00 to 19:30)"
            : "Ngày và giờ hẹn mong muốn (Ví dụ: ngày mai lúc 10h - Mở cửa 07:00 đến 19:30)");
    }

    const knownAckItems: string[] = [];
    if (hasPhone) knownAckItems.push(isEn ? `phone number **${draft.customerPhone}**` : `số điện thoại **${draft.customerPhone}**`);
    if (hasPet) {
        const speciesText = draft.petSpecies === "CAT" ? (isEn ? "cat" : "mèo") : (isEn ? "dog" : "cún");
        knownAckItems.push(isEn ? `your ${speciesText} **${draft.petName}**` : `bé ${speciesText} **${draft.petName}**`);
    }
    if (hasService) {
        knownAckItems.push(isEn ? `service **${draft.serviceName}**` : `nhu cầu **${draft.serviceName}**`);
    }
    if (hasName) {
        knownAckItems.push(isEn ? `your name **${draft.customerName}**` : `họ tên **${draft.customerName}**`);
    }
    if (hasDate && hasTime) {
        knownAckItems.push(isEn ? `slot **${draft.startTime}** on **${draft.bookingDate}**` : `khung giờ **${draft.startTime}** ngày **${draft.bookingDate}**`);
    } else if (hasDate) {
        knownAckItems.push(isEn ? `date **${draft.bookingDate}**` : `ngày **${draft.bookingDate}**`);
    }

    let ack = "";
    if (knownAckItems.length > 0) {
        ack = isEn ? `I have noted ${knownAckItems.join(", ")}.` : `Em đã ghi nhận ${knownAckItems.join(", ")} rồi ạ.`;
    }

    const intro = isEn
        ? "To prefill your booking form and reserve your slot, please provide the remaining details:"
        : "Để em điền đầy đủ 100% phiếu hẹn và chuyển anh/chị sang trang đặt lịch ngay, anh/chị cho em xin thêm:";

    const reply = `${greeting} ${ack}\n${intro}\n${missingList.map((m, idx) => `${idx + 1}. ${m}`).join("\n")}`;

    return {
        reply,
        prefillBooking: null,
        updatedDraft: draft,
        isComplete: false,
    };
}

// Khai báo công cụ Function Calling cho Gemini
const geminiTools = [
    {
        functionDeclarations: [
            {
                name: "searchCatalog",
                description: "Tìm kiếm thông tin thức ăn dinh dưỡng (hạt, pate, gel phục hồi), sữa tắm, phụ kiện hoặc dịch vụ y tế của phòng khám ANIMORA kèm giá bán niêm yết.",
                parameters: {
                    type: SchemaType.OBJECT,
                    properties: {
                        query: {
                            type: SchemaType.STRING,
                            description: "Từ khóa tìm kiếm (ví dụ: hạt mèo, pate recovery, sữa tắm yến mạch, cạo vôi răng, tiêm phòng...)",
                        },
                    },
                    required: ["query"],
                },
            },
            {
                name: "fillAndRedirectToBooking",
                description: "Chuẩn bị form đặt lịch và đưa khách hàng sang trang Đặt Lịch (/dat-lich) với toàn bộ thông tin đã điền sẵn 100% (Họ tên, SĐT, Tên thú cưng, Loài Chó/Mèo, Dịch vụ khám, Ngày hẹn, Giờ hẹn nếu có, Ghi chú triệu chứng).",
                parameters: {
                    type: SchemaType.OBJECT,
                    properties: {
                        customerName: { type: SchemaType.STRING, description: "Họ và tên của người đặt lịch" },
                        customerPhone: { type: SchemaType.STRING, description: "Số điện thoại của người đặt lịch" },
                        petName: { type: SchemaType.STRING, description: "Tên thú cưng" },
                        petSpecies: { type: SchemaType.STRING, description: "Loài thú cưng: DOG (Chó) hoặc CAT (Mèo)" },
                        serviceSlugOrName: { type: SchemaType.STRING, description: "Dịch vụ khám hoặc chăm sóc mong muốn" },
                        bookingDate: { type: SchemaType.STRING, description: "Ngày hẹn định dạng YYYY-MM-DD" },
                        startTime: { type: SchemaType.STRING, description: "Khung giờ hẹn dạng HH:mm nếu có" },
                        notes: { type: SchemaType.STRING, description: "Ghi chú thêm về triệu chứng" },
                    },
                    required: ["customerName", "customerPhone", "petName", "serviceSlugOrName"],
                },
            },
            {
                name: "checkAvailableSlots",
                description: "Kiểm tra các khung giờ 30 phút còn trống trong ngày của phòng khám",
                parameters: {
                    type: SchemaType.OBJECT,
                    properties: {
                        date: { type: SchemaType.STRING, description: "Ngày cần đặt lịch hẹn định dạng YYYY-MM-DD" },
                        serviceSlugOrName: { type: SchemaType.STRING, description: "Tên hoặc slug của dịch vụ cần đặt" },
                    },
                    required: ["date"],
                },
            },
            {
                name: "bookAppointment",
                description: "Tạo lịch hẹn khám bệnh hoặc spa trực tiếp vào hệ thống nếu khách muốn chốt mã ngay tại khung chat",
                parameters: {
                    type: SchemaType.OBJECT,
                    properties: {
                        customerName: { type: SchemaType.STRING, description: "Họ và tên của khách hàng" },
                        customerPhone: { type: SchemaType.STRING, description: "Số điện thoại của khách hàng" },
                        petName: { type: SchemaType.STRING, description: "Tên thú cưng" },
                        petSpecies: { type: SchemaType.STRING, description: "Loài thú cưng: DOG hoặc CAT" },
                        serviceSlugOrName: { type: SchemaType.STRING, description: "Dịch vụ cần đặt" },
                        bookingDate: { type: SchemaType.STRING, description: "Ngày hẹn YYYY-MM-DD" },
                        startTime: { type: SchemaType.STRING, description: "Giờ bắt đầu HH:mm" },
                        notes: { type: SchemaType.STRING, description: "Ghi chú" },
                    },
                    required: ["customerName", "customerPhone", "petName", "serviceSlugOrName", "bookingDate", "startTime"],
                },
            },
        ],
    },
];

export async function POST(req: NextRequest) {
    try {
        const clientIp = req.headers.get("x-forwarded-for") || "local-client";
        const now = Date.now();
        const lastCall = clientLastCallMap.get(clientIp) || 0;

        if (now - lastCall < 1000) {
            return NextResponse.json(
                { reply: "Bạn thao tác hơi nhanh, vui lòng chờ 1 giây rồi thử lại nhé!" },
                { status: 429 }
            );
        }
        clientLastCallMap.set(clientIp, now);

        const { message, history, draft } = await req.json();

        if (!message || typeof message !== "string" || !message.trim()) {
            return NextResponse.json({ error: "Tin nhắn không được để trống" }, { status: 400 });
        }

        const trimmedMsg = message.trim().slice(0, 400);
        const incomingDraft: BookingDraft = (draft && typeof draft === "object") ? draft : {};
        const isEn = detectLanguage(trimmedMsg, incomingDraft.language) === "en";

        // Ưu tiên xử lý điều hướng dẫn đường trực tiếp trước (Zero-latency navigation)
        const directNav = await handleNavigationIntent(trimmedMsg, isEn);
        if (directNav) {
            return NextResponse.json({
                reply: directNav.reply,
                navCard: directNav.navCard,
                updatedDraft: incomingDraft,
                isComplete: false,
            });
        }

        const contextData = await getClinicContext();
        const todayObj = new Date();
        const todayStr = `${todayObj.getFullYear()}-${String(todayObj.getMonth() + 1).padStart(2, "0")}-${String(todayObj.getDate()).padStart(2, "0")}`;
        const tomorrowObj = new Date(todayObj.getTime() + 24 * 60 * 60 * 1000);
        const tomorrowStr = `${tomorrowObj.getFullYear()}-${String(tomorrowObj.getMonth() + 1).padStart(2, "0")}-${String(tomorrowObj.getDate()).padStart(2, "0")}`;

        // Chạy bộ xử lý đa lượt Smart Multi-Turn Slot Filling
        if (!genAI) {
            const result = await handleMultiTurnBooking(incomingDraft, trimmedMsg, history);
            return NextResponse.json(result);
        }

        // Chạy qua Gemini với Function Calling nếu có API key
        try {
            const dynamicSystemPrompt = `${ANIMORA_AGENT_SYSTEM_PROMPT}

HÔM NAY LÀ NGÀY: ${todayStr} (Ngày mai là: ${tomorrowStr}).
THÔNG TIN HIỆN ĐÃ THU THẬP ĐƯỢC: ${JSON.stringify(incomingDraft)}
${contextData}
YÊU CẦU: Trả lời thân thiện, súc tích (dưới 130 từ). Luôn dùng "searchCatalog" khi khách hỏi về thức ăn/sản phẩm/dịch vụ. Khi khách đặt lịch đủ 4 thông tin, hãy gọi "fillAndRedirectToBooking"!`;

            const model = genAI.getGenerativeModel({
                model: "gemini-1.5-flash",
                systemInstruction: dynamicSystemPrompt,
                tools: geminiTools as unknown as Tool[],
                generationConfig: {
                    maxOutputTokens: 300,
                    temperature: 0.3,
                },
            });

            let recentHistory = Array.isArray(history) ? history.slice(-6) : [];
            // Gemini API bắt buộc lịch sử hội thoại phải bắt đầu bằng lượt của 'user'
            while (recentHistory.length > 0 && recentHistory[0].role === "assistant") {
                recentHistory = recentHistory.slice(1);
            }
            const chat = model.startChat({
                history: recentHistory.map((h: { role: string; content: string }) => ({
                    role: h.role === "assistant" ? "model" : "user",
                    parts: [{ text: String(h.content).slice(0, 250) }],
                })),
            });

            let result = await chat.sendMessage(trimmedMsg);
            const response = result.response;

            let prefillBookingData: Record<string, unknown> | null = null;
            let bookingCreatedData: Record<string, unknown> | null = null;

            const functionCalls = response.functionCalls();
            if (functionCalls && functionCalls.length > 0) {
                for (const call of functionCalls) {
                    const callArgs = (call.args || {}) as Record<string, unknown>;
                    if (call.name === "searchCatalog") {
                        const toolResult = await executeSearchCatalog(String(callArgs.query || ""));
                        result = await chat.sendMessage([
                            {
                                functionResponse: {
                                    name: "searchCatalog",
                                    response: toolResult,
                                },
                            },
                        ]);
                    } else if (call.name === "fillAndRedirectToBooking") {
                        const toolResult = await executeFillAndRedirectToBooking(
                            callArgs as Parameters<typeof executeFillAndRedirectToBooking>[0]
                        );
                        if (toolResult.success) {
                            prefillBookingData = toolResult as Record<string, unknown>;
                        }
                        result = await chat.sendMessage([
                            {
                                functionResponse: {
                                    name: "fillAndRedirectToBooking",
                                    response: toolResult,
                                },
                            },
                        ]);
                    } else if (call.name === "checkAvailableSlots") {
                        const toolResult = await executeCheckAvailableSlots(
                            callArgs as Parameters<typeof executeCheckAvailableSlots>[0]
                        );
                        result = await chat.sendMessage([
                            {
                                functionResponse: {
                                    name: "checkAvailableSlots",
                                    response: toolResult,
                                },
                            },
                        ]);
                    } else if (call.name === "bookAppointment") {
                        const toolResult = await executeBookAppointment(
                            callArgs as Parameters<typeof executeBookAppointment>[0]
                        );
                        if (toolResult.success) {
                            bookingCreatedData = toolResult as Record<string, unknown>;
                        }
                        result = await chat.sendMessage([
                            {
                                functionResponse: {
                                    name: "bookAppointment",
                                    response: toolResult,
                                },
                            },
                        ]);
                    }
                }
            }

            const updatedDraft = extractBookingSlots(trimmedMsg, incomingDraft);
            const reply = result.response.text();
            return NextResponse.json({
                reply,
                bookingCreated: bookingCreatedData,
                prefillBooking: prefillBookingData,
                updatedDraft,
                isComplete: Boolean(prefillBookingData),
            });
        } catch (geminiError) {
            console.warn("Gemini call failed or network offline, switching to Smart Multi-Turn fallback:", geminiError);
            const result = await handleMultiTurnBooking(incomingDraft, trimmedMsg, history);
            return NextResponse.json(result);
        }
    } catch (error) {
        console.error("Agent chat general error:", error);
        return NextResponse.json({
            reply: "Dạ em đã ghi nhận thông tin. Anh/chị có thể gọi hotline 028 3890 2468 hoặc bấm nút 'Đặt lịch khám / Spa' trên đầu trang để được phục vụ chu đáo nhất ạ!",
        });
    }
}
