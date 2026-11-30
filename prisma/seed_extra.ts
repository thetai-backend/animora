import { PrismaClient } from ".prisma/client-animora";
import bcrypt from "bcryptjs";

export async function seedExtraRiskyData(prisma: PrismaClient) {
  console.log("⚡ Đang nạp bổ sung dữ liệu đa dạng & các trường hợp Risky / Edge Cases...");

  const defaultPasswordHash = await bcrypt.hash("Animora@123", 10);
  const now = new Date();

  // Helper hàm lấy ngày
  function getDateOffsetStr(daysOffset: number): string {
    const dt = new Date(Date.now() + daysOffset * 24 * 60 * 60 * 1000);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, "0");
    const d = String(dt.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  const todayStr = getDateOffsetStr(0);
  const tomorrowStr = getDateOffsetStr(1);
  const in3DaysStr = getDateOffsetStr(3);
  const yesterdayStr = getDateOffsetStr(-1);
  const twoDaysAgoStr = getDateOffsetStr(-2);

  // Lấy danh sách nhân viên hiện có
  const manager = await prisma.user.findUnique({ where: { email: "quanly@animora.vn" } });
  const receptionist = await prisma.user.findUnique({ where: { email: "letan@animora.vn" } });
  const docNam = await prisma.user.findUnique({ where: { email: "bacsi@animora.vn" } });
  const docMinhAnh = await prisma.user.findUnique({ where: { email: "bs.minhanh@animora.vn" } });
  const docQuocBao = await prisma.user.findUnique({ where: { email: "bs.quocbao@animora.vn" } });

  if (!manager || !receptionist || !docNam || !docMinhAnh || !docQuocBao) {
    console.warn("⚠️ Nhân sự chính chưa có, vui lòng chạy seed chính trước!");
    return;
  }

  // =========================================================================
  // 1. THÊM KHÁCH HÀNG & THÚ CƯNG CÓ YẾU TỐ RISKY (Lão khoa, Sơ sinh, Dị ứng kịch liệt)
  // =========================================================================
  
  // Khách hàng 5: Chị Trần Thị Bích - có chó già suy tim + mèo con mồ côi
  const customerBich = await prisma.user.upsert({
    where: { email: "tranthibich@animora.vn" },
    update: {},
    create: {
      email: "tranthibich@animora.vn",
      passwordHash: defaultPasswordHash,
      fullName: "Trần Thị Bích",
      phone: "0988 234 567",
      address: "128 Pasteur, Bến Nghé, Quận 1, TP. Hồ Chí Minh",
      role: "CUSTOMER",
      isActive: true,
      emailVerified: true,
    },
  });

  // Thú cưng Risky 1: Chó Poodle 13 tuổi (Lão khoa) - Suy tim, suy thận, DỊ ỨNG NẶNG CEPHALEXIN
  let petLucky = await prisma.pet.findFirst({ where: { ownerId: customerBich.id, name: "Lucky" } });
  if (!petLucky) {
    petLucky = await prisma.pet.create({
      data: {
        ownerId: customerBich.id,
        name: "Lucky",
        species: "DOG",
        breed: "Poodle Toy (Lão khoa)",
        birthDate: new Date("2013-02-10"), // 13 tuổi
        gender: "MALE",
        isNeutered: true,
        coatDescription: "Trắng xám xoăn, đục thủy tinh thể 2 mắt",
        microchipCode: "900118009923001",
        allergies: "⚠️ DỊ ỨNG NẶNG: Kháng sinh nhóm Cephalosporin (Cefalexin gây phù nề mặt và khó thở cấp)",
        vaccinationHistory: "Đã ngưng tiêm ngừa theo chỉ định bác sĩ tim mạch từ năm 2024",
        dewormingHistory: "Tẩy giun định kỳ 6 tháng/lần với liều lượng cân chỉnh theo chức năng gan thận",
        status: "ALIVE",
      },
    });
  }

  // Thú cưng Risky 2: Mèo sơ sinh 1.5 tháng tuổi (Pediatric) - Nhiễm ve tai, suy dinh dưỡng, chưa vắc-xin
  let petMiu = await prisma.pet.findFirst({ where: { ownerId: customerBich.id, name: "Miu" } });
  if (!petMiu) {
    petMiu = await prisma.pet.create({
      data: {
        ownerId: customerBich.id,
        name: "Miu",
        species: "CAT",
        breed: "Mèo tam thể mồ côi",
        birthDate: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000), // 45 ngày tuổi
        gender: "FEMALE",
        isNeutered: false,
        coatDescription: "Tam thể lông ngắn, gầy trơ xương sườn",
        microchipCode: null,
        allergies: "Chưa ghi nhận dị ứng thuốc (Cơ thể cực kỳ nhạy cảm với liều lượng)",
        vaccinationHistory: "Chưa đủ cân nặng tiêm vắc-xin (cần đạt tối thiểu 0.8kg)",
        dewormingHistory: "Uống Bio-Worm liều giọt chia nhỏ theo cân nặng 500g",
        status: "ALIVE",
      },
    });
  }

  // Khách hàng 6: Anh Đặng Văn Thành - Chó to hung dữ, có tiền sử sốc phản vệ
  const customerThanh = await prisma.user.upsert({
    where: { email: "dangvanthanh@animora.vn" },
    update: {},
    create: {
      email: "dangvanthanh@animora.vn",
      passwordHash: defaultPasswordHash,
      fullName: "Đặng Văn Thành",
      phone: "0912 345 678",
      address: "520 Cách Mạng Tháng 8, Quận 10, TP. Hồ Chí Minh",
      role: "CUSTOMER",
      isActive: true,
      emailVerified: true,
    },
  });

  // Thú cưng Risky 3: Chó Rottweiler 42kg - Tiền sử SỐC PHẢN VỆ KETOPROFEN
  let petRocky = await prisma.pet.findFirst({ where: { ownerId: customerThanh.id, name: "Rocky" } });
  if (!petRocky) {
    petRocky = await prisma.pet.create({
      data: {
        ownerId: customerThanh.id,
        name: "Rocky",
        species: "DOG",
        breed: "Rottweiler thuần chủng",
        birthDate: new Date("2021-08-20"),
        gender: "MALE",
        isNeutered: false,
        coatDescription: "Đen tuyền điểm vàng đồng, cơ bắp cuồn cuộn 42kg",
        microchipCode: "900118001122334",
        allergies: "⛔ SỐC PHẢN VỆ NGUY HIỂM: Kháng viêm không steroid Ketoprofen (Tụt huyết áp trụy tim mạch)",
        vaccinationHistory: "Tiêm phòng 7 bệnh định kỳ hàng năm, sổ tiêm đầy đủ tại viện Pasteur",
        dewormingHistory: "Định kỳ viên nhai Bravecto + NexGard",
        status: "ALIVE",
      },
    });
  }

  // Khách hàng 7: Chị Nguyễn Khánh Ly - Thú cưng đặc biệt (Thỏ cảnh)
  const customerLy = await prisma.user.upsert({
    where: { email: "nguyenkhanhly@animora.vn" },
    update: {},
    create: {
      email: "nguyenkhanhly@animora.vn",
      passwordHash: defaultPasswordHash,
      fullName: "Nguyễn Khánh Ly",
      phone: "0933 789 012",
      address: "14 Thảo Điền, TP. Thủ Đức, TP. Hồ Chí Minh",
      role: "CUSTOMER",
      isActive: true,
      emailVerified: true,
    },
  });

  let petRabbit = await prisma.pet.findFirst({ where: { ownerId: customerLy.id, name: "Bông Gòn" } });
  if (!petRabbit) {
    petRabbit = await prisma.pet.create({
      data: {
        ownerId: customerLy.id,
        name: "Bông Gòn",
        species: "OTHER", // Thú đặc biệt
        breed: "Thỏ Minilop kiểng",
        birthDate: new Date("2024-01-15"),
        gender: "FEMALE",
        isNeutered: false,
        coatDescription: "Trắng tinh xù bông, tai cụp dài",
        microchipCode: null,
        allergies: "Đình trệ nhu động ruột khi căng thẳng tiếng ồn lớn",
        vaccinationHistory: "Chưa có quy chuẩn vắc-xin tại VN",
        dewormingHistory: "Nhỏ gáy Revolution định kỳ",
        status: "ALIVE",
      },
    });
  }

  // =========================================================================
  // 2. SẢN PHẨM & LÔ KHO RISKY (Lô ĐÃ HẾT HẠN, Lô CẬN HẠN, Tồn kho BỊ ÂM)
  // =========================================================================

  // Thêm 2 sản phẩm đặc thù: Vòng chống liếm Elizabeth & Thuốc thú y cấp cứu Atropine
  const prodCollar = await prisma.product.upsert({
    where: { slug: "vong-co-chong-liem-elizabeth-size-m" },
    update: { stockQuantity: -2 }, // TỒN KHO ÂM: -2 cái (Rule 10 test)
    create: {
      slug: "vong-co-chong-liem-elizabeth-size-m",
      sku: "SP-ACC-ELIZ-M",
      name: "Loa chống liếm phẫu thuật Elizabeth mềm chống sốc (Size M)",
      brand: "Animora Medical Care",
      group: "SUPPLY",
      category: "Vật tư tiêu hao",
      targetSpecies: "BOTH",
      price: 95000,
      importUnit: "Thùng",
      retailUnit: "Cái",
      conversionRate: 20,
      stockQuantity: -2, // TỒN KHO ÂM: Quầy đã xuất khẩn cấp cho ca cấp cứu dù kho = 0!
      imageUrl: "/images/product-shampoo.jpg",
      shortDescription: "Loa đeo cổ ngăn thú cưng liếm vết mổ sau phẫu thuật hoặc vết thương da liễu.",
      ingredients: "Nhựa y tế dẻo PP viền vải nỉ đệm cổ êm ái chống kích ứng da",
      benefits: "Ngăn thú cưng cắn xé vết khâu phẫu thuật hoặc liếm thuốc ngoài da, hạn chế nhiễm trùng",
      suitableFor: "Chó mèo từ 4kg đến 10kg sau tiểu phẫu, triệt sản hoặc viêm da",
      usageInstructions: "Đeo vừa vặn quanh cổ, luồn ngón tay kiểm tra độ thông thoáng thoải mái",
      storageInstructions: "Bảo quản nơi khô ráo, lau sạch bằng cồn y tế sau khi sử dụng",
      isFeaturedOnWeb: false,
      isActive: true,
    },
  });

  const prodAtropine = await prisma.product.upsert({
    where: { slug: "thuoc-tiem-cap-cuu-atropine-sulfate-1ml" },
    update: { stockQuantity: 5 },
    create: {
      slug: "thuoc-tiem-cap-cuu-atropine-sulfate-1ml",
      sku: "TH-ATROP-1ML",
      name: "Thuốc tiêm cấp cứu giải độc Atropine Sulfate 0.1% (Ống 1ml)",
      brand: "Hana Vet Pharma",
      group: "MEDICINE",
      category: "Thuốc y tế & Điều trị",
      targetSpecies: "BOTH",
      price: 45000,
      importUnit: "Hộp",
      retailUnit: "Ống",
      conversionRate: 10,
      stockQuantity: 5,
      imageUrl: "/images/product-shampoo.jpg",
      shortDescription: "Thuốc tiêm giải độc cấp cứu ngộ độc photpho hữu cơ, thuốc trừ sâu, bả chuột.",
      ingredients: "Atropine Sulfate 1mg/ml, dung môi pha tiêm vừa đủ",
      benefits: "Ức chế hệ phó giao cảm, tăng nhịp tim, giảm tiết dịch khí phế quản trong cơn sốc cấp cứu",
      suitableFor: "Chỉ định chuyên khoa thú y trong ca cấp cứu nhịp tim chậm hoặc ngộ độc",
      usageInstructions: "Tiêm bắp hoặc tiêm dưới da theo phác đồ chỉ định của Bác sĩ điều trị",
      storageInstructions: "Bảo quản tránh ánh sáng trực tiếp, nhiệt độ dưới 25 độ C",
      isFeaturedOnWeb: false,
      isActive: true,
    },
  });

  // Tìm sản phẩm thuốc Clavamox và Vắc-xin dại để thêm Lô ĐÃ HẾT HẠN (Expired)
  const prodClavamox = await prisma.product.findUnique({ where: { slug: "thuoc-khang-sinh-clavamox-drops-15ml" } });
  if (prodClavamox) {
    const expiredBatchDate = new Date(now.getTime() - 15 * 24 * 60 * 60 * 1000); // Đã hết hạn 15 ngày trước!
    const existingExpiredBatch = await prisma.inventoryBatch.findFirst({
      where: { productId: prodClavamox.id, batchNumber: "CLA-25-EXPIRED" },
    });
    if (!existingExpiredBatch) {
      const bExpired = await prisma.inventoryBatch.create({
        data: {
          productId: prodClavamox.id,
          batchNumber: "CLA-25-EXPIRED",
          expiryDate: expiredBatchDate, // HẾT HẠN -> CẢNH BÁO ĐỎ CẤM XUẤT!
          importedPackages: 1,
          conversionRate: 10,
          initialQuantity: 10,
          remainingQuantity: 4, // Còn tồn 4 lọ hết hạn cần lập phiếu xuất hủy
          importNote: "Lô hàng tồn kho cũ từ nhà cung cấp Anova Vet",
          createdById: manager.id,
        },
      });

      // Tạo giao dịch nhập kho ghi nhận
      await prisma.stockTransaction.create({
        data: {
          productId: prodClavamox.id,
          batchId: bExpired.id,
          type: "IMPORT",
          quantityChange: 10,
          note: "Nhập kho ban đầu lô CLA-25-EXPIRED",
          createdById: manager.id,
          createdByName: manager.fullName,
        },
      });

      // Tạo Phiếu Xuất Hủy (DisposalSlip) xử lý lô hết hạn này!
      await prisma.disposalSlip.upsert({
        where: { slipCode: "XH-2026-0001" },
        update: {},
        create: {
          slipCode: "XH-2026-0001",
          type: "DISPOSAL",
          productId: prodClavamox.id,
          batchId: bExpired.id,
          quantityChange: -4,
          reason: "Xuất hủy 4 lọ Clavamox hết hạn sử dụng vào ngày " + expiredBatchDate.toLocaleDateString("vi-VN"),
          createdById: manager.id,
          createdByName: manager.fullName,
        },
      });
    }
  }

  // =========================================================================
  // 3. THÊM CA NGHỈ PHÉP BÁC SĨ (Kế hoạch tuần tới & Ca đã xử lý)
  // =========================================================================
  
  // Ca nghỉ phép có kế hoạch tuần tới (Planned Leave - Không khẩn cấp): BS. Nam đi hội thảo
  await prisma.doctorLeave.upsert({
    where: { id: "leave-nam-conference" },
    update: {},
    create: {
      id: "leave-nam-conference",
      doctorId: docNam.id,
      leaveDate: in3DaysStr,
      shift: "FULL_DAY",
      isEmergency: false, // Nghỉ thường có báo trước
      reason: "Tham dự Hội nghị Thú y Chuyên đề Tim mạch Chó Mèo tại Trung tâm Hội nghị GEM Center",
      resolvedByReceptionist: true,
    },
  });

  // Ca nghỉ đột xuất ĐÃ ĐƯỢC LỄ TÂN XỬ LÝ (Resolved Emergency Leave)
  await prisma.doctorLeave.upsert({
    where: { id: "leave-minhanh-resolved" },
    update: { resolvedByReceptionist: true },
    create: {
      id: "leave-minhanh-resolved",
      doctorId: docMinhAnh.id,
      leaveDate: yesterdayStr,
      shift: "MORNING",
      isEmergency: true,
      reason: "Xe chết máy trên đường ngập nước đường Nguyễn Hữu Cảnh",
      resolvedByReceptionist: true, // ĐÃ XỬ LÝ: Lễ tân Vy đã chuyển các ca khám sang BS. Bảo
    },
  });

  // =========================================================================
  // 4. CÁC LỊCH HẸN & BỆNH ÁN RISKY
  // =========================================================================
  
  // Lấy dịch vụ
  const srvKham = await prisma.service.findUnique({ where: { slug: "kham-lam-sang-tong-quat" } });
  const srvSieuAm = await prisma.service.findUnique({ where: { slug: "sieu-am-o-bung-thai-ky" } });
  const srvCapCuu = await prisma.service.findFirst({ where: { category: "MEDICAL" } });

  if (srvKham && srvSieuAm) {
    // -----------------------------------------------------------------------
    // KỊCH BẢN RISKY 1: CA CẤP CỨU ĐỎ (EMERGENCY WALK-IN - ĐANG CHỜ BÁC SĨ ƯU TIÊN SỐ 1)
    // -----------------------------------------------------------------------
    const bEmergencyWalkin = await prisma.booking.upsert({
      where: { bookingCode: "ANM-EMG-999" },
      update: {},
      create: {
        bookingCode: "ANM-EMG-999",
        isGuest: true,
        guestName: "Hoàng Văn Long",
        guestPhone: "0903111222",
        guestEmail: "vanlong.emergency@gmail.com",
        doctorId: docNam.id,
        autoAssigned: false,
        bookingDate: todayStr,
        startTime: "16:00",
        endTime: "16:30",
        totalDurationMinutes: 30,
        status: "CHECKED_IN", // ĐÃ CHECK-IN QUẦY, ĐẨY VÀO PHÒNG KHÁM CẤP CỨU
        notes: "🚨 [CẤP CỨU ĐỎ - TRIAGE HIGH RISK] Bé chó Lu ăn nhầm socola đen, co giật liên tục, hạ thân nhiệt 37.2°C, nôn dịch bọt trắng. CẦN XỬ LÝ KHẨN CẤP!",
        pets: {
          create: [
            {
              guestPetName: "Lu",
              guestPetSpecies: "DOG",
              guestPetBreed: "Phốc Sóc Pomeranian",
              guestPetNote: "Nặng 2.2kg, co giật hôn mê, niêm mạc tím tái",
              services: {
                create: [
                  {
                    serviceId: srvKham.id,
                    serviceName: srvKham.name,
                    serviceCategory: srvKham.category,
                    price: srvKham.price,
                    durationMinutes: srvKham.durationMinutes,
                  },
                ],
              },
            },
          ],
        },
      },
    });

    // -----------------------------------------------------------------------
    // KỊCH BẢN RISKY 2: BỆNH ÁN S.O.A.P LÃO KHOA NẶNG + CÓ 2 GHI CHÚ BỔ SUNG (MedicalRecordAddendum)
    // -----------------------------------------------------------------------
    const past4DaysStr = getDateOffsetStr(-4);
    let bOldLucky = await prisma.booking.findUnique({ where: { bookingCode: "ANM-LKY-771" } });
    if (!bOldLucky) {
      bOldLucky = await prisma.booking.create({
        data: {
          bookingCode: "ANM-LKY-771",
          isGuest: false,
          customerId: customerBich.id,
          doctorId: docNam.id,
          bookingDate: past4DaysStr,
          startTime: "10:00",
          endTime: "11:00",
          totalDurationMinutes: 60,
          status: "COMPLETED",
          notes: "Khám định kỳ tim mạch và kiểm tra thận cho bé Lucky 13 tuổi",
          pets: {
            create: [
              {
                petId: petLucky.id,
                services: {
                  create: [
                    {
                      serviceId: srvKham.id,
                      serviceName: srvKham.name,
                      serviceCategory: srvKham.category,
                      price: srvKham.price,
                      durationMinutes: srvKham.durationMinutes,
                    },
                    {
                      serviceId: srvSieuAm.id,
                      serviceName: srvSieuAm.name,
                      serviceCategory: srvSieuAm.category,
                      price: srvSieuAm.price,
                      durationMinutes: srvSieuAm.durationMinutes,
                    },
                  ],
                },
              },
            ],
          },
        },
      });

      // Tạo bệnh án SOAP chi tiết chuẩn y khoa
      const recLucky = await prisma.medicalRecord.create({
        data: {
          recordCode: "BA-2026-0003",
          bookingId: bOldLucky.id,
          doctorId: docNam.id,
          customerId: customerBich.id,
          petId: petLucky.id,
          subjective: "Chó già 13 tuổi, ho khan nhiều về đêm dạng tiếng ngỗng kêu (goose honk), thở dốc sau khi đi bộ 50m. Uống nhiều nước và tiểu nhiều.",
          objective: "Nghe tim có âm thổi tâm thu độ 4/6 vùng van 2 lá. Phổi rải rác ran ẩm đáy phổi. Huyết áp đo Doppler 165/95 mmHg. Thân nhiệt 38.2°C, cân nặng 4.1kg.",
          weightKg: "4.1",
          temperatureC: "38.2",
          heartRate: "168",
          respiratoryRate: "42",
          assessment: "1. Suy tim sung huyết giai đoạn C (ACVIM Stage C) do thoái hóa van 2 lá mạn tính (MMVD).\n2. Tăng huyết áp hệ thống thứ phát.\n3. Nghi ngờ suy thận mạn kèm theo (CKD Stage 2).\n⛔ CHỐNG CHỈ ĐỊNH: Tuyệt đối không dùng Cefalexin và dịch truyền chứa Natri cao.",
          plan: "1. Vetmedin (Pimobendan 1.25mg): Uống 1 viên/lần x 2 lần/ngày (trước ăn 1h).\n2. Furosemide 20mg: 1/4 viên/lần x 2 lần/ngày trong 3 ngày rút dịch phù phổi.\n3. Hẹn tái khám đo lại huyết áp và điện tâm đồ sau 5 ngày.",
          followUpDate: new Date(now.getTime() + 1 * 24 * 60 * 60 * 1000), // Ngày mai tái khám -> HIỆN TAB NHẮC HẸN!
          followUpNote: "Đo lại huyết áp Doppler và kiểm tra nhịp thở khi ngủ (SRR) của bé Lucky",
          status: "LOCKED",
          isLocked: true,
          lockedAt: new Date(now.getTime() - 4 * 24 * 60 * 60 * 1000),
        },
      });

      // Thêm 2 Phụ lục ghi chú y khoa (Addendum) sau khi bệnh án đã khóa cứng
      await prisma.medicalRecordAddendum.create({
        data: {
          medicalRecordId: recLucky.id,
          authorId: docNam.id,
          authorName: docNam.fullName,
          content: "KẾT QUẢ XÉT NGHIỆM MÁU BỔ SUNG (Nhận lúc 16:30): Creatinine 195 umol/L (tăng nhẹ), BUN 14.2 mmol/L. Giữ nguyên phác đồ Pimobendan, bổ sung men thận Pronefra 1ml/ngày.",
          createdAt: new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000),
        },
      });

      await prisma.medicalRecordAddendum.create({
        data: {
          medicalRecordId: recLucky.id,
          authorId: docNam.id,
          authorName: docNam.fullName,
          content: "Chủ nuôi gọi hotline báo bé đã giảm cơn ho đêm, nhịp thở lúc ngủ đạt 26 lần/phút (ổn định an toàn < 30). Dặn chủ tiếp tục đếm nhịp thở hàng ngày.",
          createdAt: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000),
        },
      });

      // ---------------------------------------------------------------------
      // KỊCH BẢN RISKY 3: HÓA ĐƠN CÓ LỊCH SỬ CHỈNH SỬA THUỐC VÀ GHI AUDIT LOG (InvoiceAuditLog)
      // ---------------------------------------------------------------------
      const invLucky = await prisma.invoice.create({
        data: {
          invoiceCode: "HD-2026-0004",
          type: "CLINIC",
          bookingId: bOldLucky.id,
          medicalRecordId: recLucky.id,
          customerId: customerBich.id,
          petSummary: "Lucky (Chó - Poodle Toy 13 tuổi)",
          doctorId: docNam.id,
          cashierId: receptionist.id,
          subtotal: 780000,
          eventDiscountAmount: 0,
          couponDiscountAmount: 0,
          totalAmount: 780000,
          paymentMethod: "VIETQR",
          status: "PAID",
          paidAt: new Date(now.getTime() - 4 * 24 * 60 * 60 * 1000),
          notes: "Lễ tân Thảo Vy đã điều chỉnh lại số lượng thuốc Furosemide theo chỉ định bác sĩ",
          items: {
            create: [
              {
                itemType: "SERVICE",
                serviceId: srvKham.id,
                name: srvKham.name,
                category: "MEDICAL",
                unit: "Lần",
                quantity: 1,
                unitPrice: srvKham.price,
                totalPrice: srvKham.price,
                addedByRole: "DOCTOR",
              },
              {
                itemType: "SERVICE",
                serviceId: srvSieuAm.id,
                name: srvSieuAm.name,
                category: "MEDICAL",
                unit: "Lần",
                quantity: 1,
                unitPrice: srvSieuAm.price,
                totalPrice: srvSieuAm.price,
                addedByRole: "DOCTOR",
              },
              {
                itemType: "MEDICINE",
                name: "Thuốc tim Pimobendan Vetmedin 1.25mg",
                category: "MEDICINE",
                unit: "Viên",
                quantity: 10,
                unitPrice: 35000,
                totalPrice: 350000,
                dosageInstruction: "Uống 1 viên/lần x 2 lần/ngày",
                addedByRole: "DOCTOR",
              },
            ],
          },
        },
      });

      // Tạo 2 bản ghi AUDIT LOG cho hóa đơn (Test Rule 8: Kiểm toán chỉnh sửa thuốc tại quầy)
      await prisma.invoiceAuditLog.create({
        data: {
          invoiceId: invLucky.id,
          actorId: receptionist.id,
          actorName: receptionist.fullName,
          action: "UPDATE_QUANTITY",
          itemName: "Thuốc lợi tiểu Furosemide 20mg",
          detail: "Lễ tân Trần Thảo Vy giảm số lượng từ 10 viên xuống 5 viên (Bác sĩ Nam chỉ định uống thử 3 ngày rút dịch trước)",
          createdAt: new Date(now.getTime() - 4 * 24 * 60 * 60 * 1000 + 15 * 60 * 1000),
        },
      });

      await prisma.invoiceAuditLog.create({
        data: {
          invoiceId: invLucky.id,
          actorId: receptionist.id,
          actorName: receptionist.fullName,
          action: "ADD_ITEM",
          itemName: "Gói pate Royal Canin Renal cho chó suy thận",
          detail: "Lễ tân Trần Thảo Vy gộp thêm 2 gói pate dinh dưỡng Renal theo yêu cầu của khách tại quầy thu ngân",
          createdAt: new Date(now.getTime() - 4 * 24 * 60 * 60 * 1000 + 20 * 60 * 1000),
        },
      });
    }

    // -----------------------------------------------------------------------
    // KỊCH BẢN RISKY 4: HÓA ĐƠN ÁP DỤNG KHUYẾN MÃI CỘNG DỒN (Rule 9: Sự kiện % + Coupon cố định)
    // -----------------------------------------------------------------------
    const existingPromoInvoice = await prisma.invoice.findUnique({ where: { invoiceCode: "HD-2026-0005" } });
    if (!existingPromoInvoice) {
      // Subtotal = 550.000đ. Giảm sự kiện 20% (-110.000đ) -> Còn 440.000đ. Giảm coupon ANM50K (-50.000đ) -> Tổng 390.000đ
      await prisma.invoice.create({
        data: {
          invoiceCode: "HD-2026-0005",
          type: "CLINIC",
          customerId: customerThanh.id,
          petSummary: "Rocky (Chó - Rottweiler 42kg)",
          doctorId: docMinhAnh.id,
          cashierId: receptionist.id,
          subtotal: 550000,
          eventDiscountAmount: 110000, // 20%
          couponDiscountAmount: 50000,  // Mã 50k
          appliedEventPromoTitle: "Tuần lễ Tri ân Khách hàng Thân thiết (Giảm 20%)",
          appliedCouponCode: "ANM50K",
          appliedCouponTitle: "Mã giảm giá thành viên mới ANM50K",
          totalAmount: 390000,
          paymentMethod: "CASH",
          cashReceived: 400000,
          cashChange: 10000,
          status: "PAID",
          paidAt: new Date(now.getTime() - 1 * 60 * 60 * 1000), // 1 giờ trước
          notes: "Khách thanh toán tiền mặt 400k, thối lại 10k. Đã áp dụng chiết khấu 2 tầng minh bạch.",
          items: {
            create: [
              {
                itemType: "SERVICE",
                serviceId: srvKham.id,
                name: "Gói Khám chuyên khoa Da liễu & Soi mẫu da",
                category: "MEDICAL",
                unit: "Lần",
                quantity: 1,
                unitPrice: 250000,
                totalPrice: 250000,
                addedByRole: "DOCTOR",
              },
              {
                itemType: "SHOP_PRODUCT",
                name: "Sữa tắm trị viêm da Malaseb 250ml",
                category: "SHOP",
                unit: "Chai",
                quantity: 1,
                unitPrice: 300000,
                totalPrice: 300000,
                addedByRole: "RECEPTIONIST",
              },
            ],
          },
        },
      });
    }

    // -----------------------------------------------------------------------
    // KỊCH BẢN RISKY 5: HÓA ĐƠN PENDING TỒN TỪ HÔM QUA (Nợ chưa thanh toán - Cảnh báo đối soát)
    // -----------------------------------------------------------------------
    const existingOverdueInvoice = await prisma.invoice.findUnique({ where: { invoiceCode: "HD-2026-0006" } });
    if (!existingOverdueInvoice) {
      await prisma.invoice.create({
        data: {
          invoiceCode: "HD-2026-0006",
          type: "CLINIC",
          customerId: customerLy.id,
          petSummary: "Bông Gòn (Thỏ Minilop)",
          doctorId: docQuocBao.id,
          subtotal: 350000,
          totalAmount: 350000,
          status: "PENDING", // PENDING từ hôm qua chưa thanh toán!
          notes: "⚠️ Khách quên mang ví/điện thoại hết pin, xin thanh toán chuyển khoản sau trong ngày hôm nay",
          createdAt: new Date(now.getTime() - 22 * 60 * 60 * 1000), // Cách đây 22 tiếng (hôm qua)
          items: {
            create: [
              {
                itemType: "SERVICE",
                serviceId: srvKham.id,
                name: "Khám chuyên khoa Thú nhỏ gặm nhấm",
                category: "MEDICAL",
                unit: "Lần",
                quantity: 1,
                unitPrice: 200000,
                totalPrice: 200000,
                addedByRole: "DOCTOR",
              },
              {
                itemType: "MEDICINE",
                name: "Men vi sinh hỗ trợ tiêu hóa thỏ cỏ Timothy",
                category: "MEDICINE",
                unit: "Tuýp",
                quantity: 1,
                unitPrice: 150000,
                totalPrice: 150000,
                dosageInstruction: "Bơm trực tiếp khóe miệng 1ml/lần sau ăn",
                addedByRole: "DOCTOR",
              },
            ],
          },
        },
      });
    }
  }

  // =========================================================================
  // 5. THÊM PHIẾU XUẤT VẬT TƯ NỘI BỘ TIÊU HAO PHÒNG CẤP CỨU (InternalUsageSlip)
  // =========================================================================
  const existingUsageSlip = await prisma.internalUsageSlip.findUnique({ where: { slipCode: "XK-2026-0002" } });
  if (!existingUsageSlip && prodCollar) {
    await prisma.internalUsageSlip.create({
      data: {
        slipCode: "XK-2026-0002",
        productId: prodCollar.id,
        quantity: 2,
        department: "Khoa Phẫu thuật & Hồi sức Cấp cứu",
        reason: "Xuất dùng 2 loa Elizabeth bảo hộ khẩn cấp cho 2 ca cấp cứu cắn xé vết thương",
        createdById: docQuocBao.id,
        createdByName: docQuocBao.fullName,
      },
    });
  }

  console.log("✅ Hoàn tất nạp dữ liệu Risky & Edge Cases xuất sắc!");
}
