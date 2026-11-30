// src/components/agent/AnimoraChatWidget.tsx
"use client";

import React, { useState, useRef, useEffect } from "react";
import { Bot, X, Send, Sparkles, CalendarCheck2, ExternalLink, ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface BookingInfo {
    bookingCode: string;
    bookingDate: string;
    startTime: string;
    endTime: string;
    serviceName: string;
    servicePrice: number;
    petName: string;
    doctorName: string;
    clinicAddress: string;
}

interface PrefillBookingInfo {
    redirectUrl: string;
    customerName: string;
    customerPhone: string;
    petName: string;
    petSpecies: string;
    serviceName: string;
    servicePrice: number;
    bookingDate: string;
    startTime?: string;
    notes?: string;
}

interface NavCardInfo {
    title: string;
    description?: string;
    url: string;
    buttonText: string;
    badge?: string;
    productPrice?: number;
    imageUrl?: string;
}

interface ChatMessage {
    role: "user" | "assistant";
    content: string;
    bookingCard?: BookingInfo;
    prefillCard?: PrefillBookingInfo;
    navCard?: NavCardInfo;
}

const QUICK_SUGGESTIONS = [
    "Có bán hạt Royal Canin cho mèo không?",
    "Pate dinh dưỡng phục hồi giá bao nhiêu?",
    "Tôi muốn đặt lịch khám cho bé cún",
    "Dịch vụ cạo vôi răng cho thú cưng",
];

function renderFormattedMessage(content: string, onLinkClick: (url: string) => void) {
    if (!content) return null;
    const lines = content.split("\n");

    return (
        <div className="space-y-1">
            {lines.map((line, lIdx) => {
                if (!line.trim()) return <div key={lIdx} className="h-1.5" />;

                // Parse links: [label](url) and bold: **text**
                const parts: React.ReactNode[] = [];
                const regex = /\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*/g;
                let lastIndex = 0;
                let match;

                while ((match = regex.exec(line)) !== null) {
                    if (match.index > lastIndex) {
                        parts.push(line.slice(lastIndex, match.index));
                    }
                    if (match[1] && match[2]) {
                        const label = match[1];
                        const url = match[2];
                        parts.push(
                            <button
                                key={`${lIdx}-${match.index}`}
                                type="button"
                                onClick={() => onLinkClick(url)}
                                className="inline-flex items-center gap-0.5 font-bold text-[#0F766E] hover:text-[#0B5D56] underline cursor-pointer"
                            >
                                <span>{label}</span>
                                <ExternalLink className="h-2.5 w-2.5 inline" />
                            </button>
                        );
                    } else if (match[3]) {
                        parts.push(
                            <strong key={`${lIdx}-${match.index}`} className="font-bold text-inherit">
                                {match[3]}
                            </strong>
                        );
                    }
                    lastIndex = regex.lastIndex;
                }

                if (lastIndex < line.length) {
                    parts.push(line.slice(lastIndex));
                }

                return (
                    <div key={lIdx} className="leading-relaxed">
                        {parts}
                    </div>
                );
            })}
        </div>
    );
}

export function AnimoraChatWidget() {
    const router = useRouter();
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState<ChatMessage[]>([
        {
            role: "assistant",
            content: "Xin chào! 🐾 Em là Trợ lý ảo ANIMORA. Anh/chị cần đặt lịch cho bé nào, khám gì và ngày nào? Em sẽ hỗ trợ ghi nhận từng thông tin, điền sẵn 100% phiếu và tự động chuyển anh/chị sang trang Đặt Lịch ngay nhé!",
        },
    ]);
    const [input, setInput] = useState("");
    const [loading, setLoading] = useState(false);
    const [bookingDraft, setBookingDraft] = useState<Record<string, unknown>>({});
    const [countdown, setCountdown] = useState<number | null>(null);
    const [redirectTargetUrl, setRedirectTargetUrl] = useState<string | null>(null);
    const scrollRef = useRef<HTMLDivElement>(null);
    const messagesContainerRef = useRef<HTMLDivElement>(null);
    const lastScrollTopRef = useRef<number | null>(null);

    const handleScroll = () => {
        if (messagesContainerRef.current) {
            lastScrollTopRef.current = messagesContainerRef.current.scrollTop;
        }
    };

    const handleClose = () => {
        if (messagesContainerRef.current) {
            lastScrollTopRef.current = messagesContainerRef.current.scrollTop;
        }
        setIsOpen(false);
    };

    const handleNavigate = React.useCallback((url: string) => {
        setIsOpen(false);
        if (url.startsWith("/#")) {
            const rawAfter = url.replace("/#", "");
            const [hash, queryString] = rawAfter.split("?");

            if (queryString && typeof window !== "undefined") {
                const params = new URLSearchParams(queryString);
                const species = params.get("species");
                const category = params.get("category");
                window.dispatchEvent(
                    new CustomEvent("animora:filter-shop", {
                        detail: { species, category },
                    })
                );
            }

            if (typeof window !== "undefined" && window.location.pathname === "/") {
                const el = document.getElementById(hash);
                if (el) {
                    el.scrollIntoView({ behavior: "smooth" });
                    return;
                }
            }
        }
        router.push(url);
    }, [router]);

    // Khôi phục chính xác vị trí tin nhắn gần nhất khi mở lại widget
    useEffect(() => {
        if (isOpen) {
            const timer = setTimeout(() => {
                if (messagesContainerRef.current && lastScrollTopRef.current !== null && lastScrollTopRef.current > 0) {
                    messagesContainerRef.current.scrollTop = lastScrollTopRef.current;
                } else {
                    scrollRef.current?.scrollIntoView({ behavior: "auto" });
                }
            }, 30);
            return () => clearTimeout(timer);
        }
    }, [isOpen]);

    useEffect(() => {
        if (isOpen) {
            scrollRef.current?.scrollIntoView({ behavior: "smooth" });
        }
    }, [messages, countdown, isOpen]);

    // Tự động chuyển hướng khi đếm ngược về 0
    useEffect(() => {
        if (countdown === null) return;
        if (countdown <= 0) {
            if (redirectTargetUrl) {
                setIsOpen(false);
                router.push(redirectTargetUrl);
            }
            setCountdown(null);
            return;
        }
        const timer = setTimeout(() => {
            setCountdown(prev => (prev !== null ? prev - 1 : null));
        }, 1000);
        return () => clearTimeout(timer);
    }, [countdown, redirectTargetUrl, router]);

    const sendMessage = async (textToSend: string) => {
        if (!textToSend.trim() || loading) return;

        const userMsg = textToSend.trim();
        setInput("");
        const newHistory = [...messages, { role: "user" as const, content: userMsg }];
        setMessages(newHistory);
        setLoading(true);

        try {
            const payloadHistory = messages.slice(-10).map(m => ({ role: m.role, content: m.content }));
            const res = await fetch("/api/agent/chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    message: userMsg,
                    history: payloadHistory,
                    draft: bookingDraft,
                }),
            });
            const data = await res.json();

            if (data.updatedDraft) {
                setBookingDraft(data.updatedDraft);
            }

            if (data.prefillBooking && data.prefillBooking.redirectUrl) {
                setRedirectTargetUrl(data.prefillBooking.redirectUrl);
                setCountdown(3); // 3 giây đếm ngược tự động chuyển trang
            }

            setMessages([
                ...newHistory,
                {
                    role: "assistant",
                    content: data.reply || data.error,
                    bookingCard: data.bookingCreated || undefined,
                    prefillCard: data.prefillBooking || undefined,
                    navCard: data.navCard || undefined,
                },
            ]);
        } catch {
            setMessages([
                ...newHistory,
                { role: "assistant", content: "Dạ kết nối tạm thời bận, anh/chị vui lòng thử lại sau giây lát ạ!" },
            ]);
        } finally {
            setTimeout(() => setLoading(false), 500);
        }
    };

    const handleSend = (e: React.FormEvent) => {
        e.preventDefault();
        sendMessage(input);
    };

    return (
        <div className="fixed bottom-6 right-6 z-50 font-sans">
            {!isOpen && (
                <button
                    onClick={() => setIsOpen(true)}
                    className="flex items-center gap-2.5 rounded-full bg-[#0F766E] px-5 py-3.5 text-sm font-extrabold text-white shadow-xl shadow-[#0F766E]/30 transition hover:scale-105 hover:bg-[#0B5D56]"
                >
                    <Bot className="h-5 w-5 animate-bounce" />
                    <span>Hỏi Trợ lý ANIMORA</span>
                    <span className="flex h-2 w-2 rounded-full bg-[#F97316]" />
                </button>
            )}

            <div
                className={`h-[590px] w-[400px] flex-col rounded-3xl border border-[#0F766E]/20 bg-[#FAF9F6] shadow-2xl overflow-hidden transition-all duration-200 ${
                    isOpen ? "flex animate-in fade-in zoom-in-95" : "hidden"
                }`}
            >
                {/* Header */}
                <div className="flex items-center justify-between bg-[#0F766E] px-5 py-4 text-white">
                    <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15">
                            <Sparkles className="h-5 w-5 text-[#F97316]" />
                        </div>
                        <div>
                            <h4 className="text-sm font-extrabold leading-tight">Trợ lý ảo ANIMORA</h4>
                            <p className="text-[11px] text-emerald-100">Hỗ trợ đặt lịch 100% & Tư vấn y khoa</p>
                        </div>
                    </div>
                    <button onClick={handleClose} className="rounded-lg p-1.5 hover:bg-white/10 transition">
                        <X className="h-5 w-5" />
                    </button>
                </div>

                {/* Messages Body */}
                <div
                    ref={messagesContainerRef}
                    onScroll={handleScroll}
                    className="flex-1 overflow-y-auto p-4 space-y-3.5 text-xs leading-relaxed"
                >
                        {messages.map((m, idx) => (
                            <div
                                key={idx}
                                className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
                            >
                                <div
                                    className={`max-w-[88%] rounded-2xl px-4 py-2.5 ${m.role === "user"
                                        ? "bg-[#0F766E] text-white rounded-tr-xs"
                                        : "bg-white text-[#132A2E] border border-[#132A2E]/8 shadow-xs rounded-tl-xs"
                                        }`}
                                >
                                    {m.role === "assistant"
                                        ? renderFormattedMessage(m.content, handleNavigate)
                                        : m.content
                                    }
                                </div>

                                {/* NAVIGATION CARD (Dẫn đường đến Sản phẩm, Dịch vụ, Đặt lịch, Tra cứu) */}
                                {m.navCard && (
                                    <div className="mt-2.5 w-[94%] rounded-2xl border-2 border-[#0F766E]/30 bg-white p-3.5 text-[#132A2E] shadow-md space-y-2.5 animate-in fade-in zoom-in-95">
                                        <div className="flex items-center justify-between">
                                            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                                                {m.navCard.badge || "Lối tắt chuyển trang"}
                                            </span>
                                            <ExternalLink className="h-3.5 w-3.5 text-[#0F766E]" />
                                        </div>

                                        {m.navCard.imageUrl && (
                                            <div className="relative h-28 w-full overflow-hidden rounded-xl bg-slate-100 border border-slate-200">
                                                <img
                                                    src={m.navCard.imageUrl}
                                                    alt={m.navCard.title}
                                                    className="h-full w-full object-cover"
                                                />
                                            </div>
                                        )}

                                        <div>
                                            <h5 className="font-extrabold text-[13px] text-[#132A2E] leading-snug">
                                                {m.navCard.title}
                                            </h5>
                                            {m.navCard.productPrice && (
                                                <div className="mt-1 text-xs font-extrabold text-[#F97316]">
                                                    {m.navCard.productPrice.toLocaleString('vi-VN')}đ
                                                </div>
                                            )}
                                            {m.navCard.description && (
                                                <p className="mt-1 text-[11px] text-[#476268] line-clamp-2 leading-relaxed">
                                                    {m.navCard.description}
                                                </p>
                                            )}
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => handleNavigate(m.navCard!.url)}
                                            className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#0F766E] py-2 px-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#0B5D56] active:scale-95"
                                        >
                                            <span>👉 {m.navCard.buttonText || "Đi đến trang ngay"}</span>
                                            <ArrowRight className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                )}

                                {/* PRE-FILL CARD (Điền sẵn 100% và đưa sang trang đặt lịch) */}
                                {m.prefillCard && (
                                    <div className="mt-2.5 w-[94%] rounded-2xl border-2 border-[#0F766E]/40 bg-white p-3.5 text-[#132A2E] shadow-md space-y-2.5 animate-in fade-in zoom-in-95">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-1.5 text-[#0F766E] font-extrabold text-[12px]">
                                                <Sparkles className="h-4 w-4 text-[#F97316]" />
                                                <span>PHIẾU HẸN ĐÃ ĐIỀN SẴN 100%</span>
                                            </div>
                                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                                Đã sẵn sàng
                                            </span>
                                        </div>

                                        <div className="rounded-xl bg-[#FAF9F6] border border-[#132A2E]/10 p-2.5 space-y-1 text-[11px]">
                                            <div className="flex items-center justify-between">
                                                <span className="text-[#476268]">Người đặt:</span>
                                                <span className="font-bold text-[#132A2E]">{m.prefillCard.customerName} • {m.prefillCard.customerPhone}</span>
                                            </div>
                                            <div className="flex items-center justify-between">
                                                <span className="text-[#476268]">Thú cưng:</span>
                                                <span className="font-bold text-[#132A2E]">
                                                    {m.prefillCard.petName} ({m.prefillCard.petSpecies === "CAT" ? "Mèo" : "Chó"})
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between">
                                                <span className="text-[#476268]">Dịch vụ:</span>
                                                <span className="font-bold text-[#0F766E]">
                                                    {m.prefillCard.serviceName} ({m.prefillCard.servicePrice.toLocaleString('vi-VN')}đ)
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between">
                                                <span className="text-[#476268]">Ngày hẹn:</span>
                                                <span className="font-bold text-[#132A2E]">
                                                    {m.prefillCard.bookingDate} {m.prefillCard.startTime ? `(lúc ${m.prefillCard.startTime})` : ""}
                                                </span>
                                            </div>
                                        </div>

                                        {/* Thanh đếm ngược tự động chuyển trang */}
                                        {countdown !== null && countdown > 0 && (
                                            <div className="flex items-center justify-between rounded-xl bg-emerald-100/90 px-3 py-1.5 text-[11px] font-bold text-emerald-950 animate-pulse">
                                                <span>🚀 Đang chuyển hướng sau {countdown}s...</span>
                                                <button
                                                    type="button"
                                                    onClick={() => setCountdown(null)}
                                                    className="text-[10px] text-emerald-800 underline hover:text-emerald-950 font-medium"
                                                >
                                                    Ở lại chat
                                                </button>
                                            </div>
                                        )}

                                        <button
                                            type="button"
                                            onClick={() => {
                                                setCountdown(null);
                                                setIsOpen(false);
                                                router.push(m.prefillCard!.redirectUrl);
                                            }}
                                            className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#0F766E] py-2.5 px-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#0B5D56] active:scale-95"
                                        >
                                            <span>👉 Chuyển Sang Trang Đặt Lịch Ngay</span>
                                            <ArrowRight className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                )}

                                {/* Booking Confirmation Card nếu AI đã tạo lịch hoàn tất */}
                                {m.bookingCard && (
                                    <div className="mt-2.5 w-[92%] rounded-2xl border-2 border-emerald-500/30 bg-emerald-50/70 p-3.5 text-emerald-950 shadow-sm space-y-2">
                                        <div className="flex items-center gap-1.5 text-emerald-800 font-extrabold text-[12px]">
                                            <CalendarCheck2 className="h-4 w-4 text-emerald-600 shrink-0" />
                                            <span>XÁC NHẬN ĐẶT LỊCH THÀNH CÔNG</span>
                                        </div>
                                        <div className="flex items-center justify-between bg-white rounded-xl p-2.5 border border-emerald-200">
                                            <span className="text-[11px] font-bold text-[#476268]">Mã đặt lịch:</span>
                                            <span className="font-mono text-base font-extrabold text-[#0F766E]">
                                                {m.bookingCard.bookingCode}
                                            </span>
                                        </div>
                                        <div className="space-y-1 text-[11px]">
                                            <p>🐾 <strong>Thú cưng:</strong> {m.bookingCard.petName}</p>
                                            <p>🩺 <strong>Dịch vụ:</strong> {m.bookingCard.serviceName} ({m.bookingCard.servicePrice ? m.bookingCard.servicePrice.toLocaleString('vi-VN') + 'đ' : ''})</p>
                                            <p>⏰ <strong>Thời gian:</strong> {m.bookingCard.startTime} – {m.bookingCard.endTime} ({m.bookingCard.bookingDate})</p>
                                            <p>👨‍⚕️ <strong>Bác sĩ:</strong> {m.bookingCard.doctorName}</p>
                                        </div>
                                        <div className="pt-1 border-t border-emerald-200/60 flex items-center justify-between text-[11px]">
                                            <span className="text-emerald-700 font-semibold italic">Không cần đặt cọc</span>
                                            <Link
                                                href={`/tra-cuu`}
                                                className="inline-flex items-center gap-1 text-[#0F766E] font-bold hover:underline"
                                            >
                                                <span>Tra cứu / Hủy lịch</span>
                                                <ExternalLink className="h-3 w-3" />
                                            </Link>
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))}
                        {loading && (
                            <div className="flex justify-start">
                                <div className="rounded-2xl rounded-tl-xs border border-[#132A2E]/8 bg-white px-4 py-2 text-xs text-[#476268] shadow-xs flex items-center gap-1.5">
                                    <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#0F766E] animate-ping" />
                                    <span>Trợ lý đang xử lý và chuẩn bị phiếu đặt lịch...</span>
                                </div>
                            </div>
                        )}
                        <div ref={scrollRef} />
                    </div>

                    {/* Quick Suggestions Chips */}
                    {messages.length <= 2 && (
                        <div className="px-3 py-2 bg-slate-50 border-t border-[#132A2E]/8 flex gap-1.5 overflow-x-auto no-scrollbar text-[11px]">
                            {QUICK_SUGGESTIONS.map((sug, sIdx) => (
                                <button
                                    key={sIdx}
                                    type="button"
                                    onClick={() => sendMessage(sug)}
                                    className="whitespace-nowrap rounded-lg border border-[#0F766E]/20 bg-white px-2.5 py-1 text-[#0F766E] hover:bg-[#0F766E]/10 transition font-medium"
                                >
                                    {sug}
                                </button>
                            ))}
                        </div>
                    )}

                    {/* Input Form */}
                    <form onSubmit={handleSend} className="border-t border-[#132A2E]/10 bg-white p-3 flex gap-2">
                        <input
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            placeholder="Nhập họ tên, SĐT, tên bé hoặc dịch vụ..."
                            className="flex-1 rounded-xl border border-[#132A2E]/15 bg-[#FAF9F6] px-3.5 py-2 text-xs focus:outline-none focus:border-[#0F766E]"
                        />
                        <button
                            type="submit"
                            disabled={loading || !input.trim()}
                            className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F97316] text-white transition hover:bg-[#EA580C] disabled:opacity-50"
                        >
                            <Send className="h-4 w-4" />
                        </button>
                    </form>
                </div>
        </div>
    );
}
