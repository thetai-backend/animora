import { describe, expect, it, vi, afterEach } from "vitest";
import {
  daysUntilExpiry,
  deductStockFEFO,
  isExpiringWithin30Days,
  restoreStockForPartialReturn,
} from "@/lib/inventory-utils";

describe("inventory-utils FEFO & expiry helpers", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("nhận diện đúng lô hàng cận hạn trong vòng 30 ngày", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-01T00:00:00Z"));

    expect(daysUntilExpiry("2026-11-16T00:00:00Z")).toBe(15);
    expect(isExpiringWithin30Days("2026-11-16T00:00:00Z")).toBe(true);
    expect(isExpiringWithin30Days("2026-12-15T00:00:00Z")).toBe(false);
  });

  it("trừ kho đúng thứ tự FEFO (lô hạn gần nhất trừ trước, tách qua nhiều lô)", async () => {
    const batchUpdates: Array<{ id: string; decrement: number }> = [];
    const stockTxCreates: Array<Record<string, unknown>> = [];

    const mockTx = {
      inventoryBatch: {
        findMany: vi.fn().mockResolvedValue([
          { id: "batch-early", batchNumber: "LOT-A1", remainingQuantity: 3 },
          { id: "batch-later", batchNumber: "LOT-B2", remainingQuantity: 10 },
        ]),
        update: vi.fn().mockImplementation(async ({ where, data }) => {
          batchUpdates.push({ id: where.id, decrement: data.remainingQuantity.decrement });
          return {};
        }),
      },
      stockTransaction: {
        create: vi.fn().mockImplementation(async ({ data }) => {
          stockTxCreates.push(data);
          return {};
        }),
      },
      product: {
        update: vi.fn().mockResolvedValue({ stockQuantity: 8 }),
      },
    };

    const result = await deductStockFEFO({
      productId: "prod-1",
      quantity: 5,
      type: "SALE_DEDUCT",
      referenceId: "inv-1",
      note: "Xuất bán hóa đơn INV-1",
      actorId: "cashier-1",
      actorName: "Lễ tân",
      tx: mockTx as unknown as Parameters<typeof deductStockFEFO>[0]["tx"],
    });

    expect(result.wentNegative).toBe(false);
    expect(result.newStockQuantity).toBe(8);
    expect(result.deductedBatches).toEqual([
      { batchId: "batch-early", batchNumber: "LOT-A1", quantity: 3 },
      { batchId: "batch-later", batchNumber: "LOT-B2", quantity: 2 },
    ]);
    expect(batchUpdates).toEqual([
      { id: "batch-early", decrement: 3 },
      { id: "batch-later", decrement: 2 },
    ]);
    expect(stockTxCreates).toHaveLength(2);
  });

  it("cho phép xuất âm tạm thời kèm cảnh báo khi lô hàng không đủ (Rule 10)", async () => {
    const stockTxCreates: Array<Record<string, unknown>> = [];

    const mockTx = {
      inventoryBatch: {
        findMany: vi.fn().mockResolvedValue([
          { id: "batch-1", batchNumber: "LOT-01", remainingQuantity: 2 },
        ]),
        update: vi.fn().mockResolvedValue({}),
      },
      stockTransaction: {
        create: vi.fn().mockImplementation(async ({ data }) => {
          stockTxCreates.push(data);
          return {};
        }),
      },
      product: {
        update: vi.fn().mockResolvedValue({ stockQuantity: -3 }),
      },
    };

    const result = await deductStockFEFO({
      productId: "prod-2",
      quantity: 5,
      type: "SALE_DEDUCT",
      referenceId: "inv-2",
      note: "Bán quầy",
      tx: mockTx as unknown as Parameters<typeof deductStockFEFO>[0]["tx"],
    });

    expect(result.wentNegative).toBe(true);
    expect(result.newStockQuantity).toBe(-3);
    expect(result.deductedBatches).toEqual([
      { batchId: "batch-1", batchNumber: "LOT-01", quantity: 2 },
      { batchId: null, batchNumber: null, quantity: 3 },
    ]);
    expect(String(stockTxCreates[1].note)).toContain("CẢNH BÁO");
  });

  it("hoàn kho trả hàng Shop từng phần về đúng các lô FEFO đã xuất (không hoàn trùng lặp)", async () => {
    const batchIncrements: Array<{ id: string; increment: number }> = [];
    const returnTxCreates: Array<Record<string, unknown>> = [];

    const mockTx = {
      stockTransaction: {
        findMany: vi
          .fn()
          // Lần 1: SALE_DEDUCT (đã xuất 2 từ LOT-1, 3 từ LOT-2)
          .mockResolvedValueOnce([
            { batchId: "b1", quantityChange: -2, batch: { id: "b1", batchNumber: "LOT-1" } },
            { batchId: "b2", quantityChange: -3, batch: { id: "b2", batchNumber: "LOT-2" } },
          ])
          // Lần 2: RETURN trước đó (đã từng trả 1 của LOT-1)
          .mockResolvedValueOnce([{ batchId: "b1", quantityChange: 1 }]),
        create: vi.fn().mockImplementation(async ({ data }) => {
          returnTxCreates.push(data);
          return {};
        }),
      },
      product: {
        findUnique: vi.fn().mockResolvedValue({ id: "p-shop", name: "Hạt Royal Canin", retailUnit: "Túi" }),
        update: vi.fn().mockResolvedValue({}),
      },
      inventoryBatch: {
        findUnique: vi.fn().mockImplementation(async ({ where }) => ({ id: where.id })),
        update: vi.fn().mockImplementation(async ({ where, data }) => {
          batchIncrements.push({ id: where.id, increment: data.remainingQuantity.increment });
          return {};
        }),
      },
    };

    const res = await restoreStockForPartialReturn({
      invoiceId: "inv-ret",
      invoiceCode: "HD-RET-01",
      productId: "p-shop",
      quantity: 2,
      reason: "Khách đổi loại hạt khác",
      actorId: "mgr-1",
      actorName: "Quản lý",
      tx: mockTx as unknown as Parameters<typeof restoreStockForPartialReturn>[0]["tx"],
    });

    // LOT-1 còn 2 - 1 = 1 khả hoàn; LOT-2 hoàn tiếp 1 -> tổng cộng 2
    expect(res.restoredCount).toBe(2);
    expect(batchIncrements).toEqual([
      { id: "b1", increment: 1 },
      { id: "b2", increment: 1 },
    ]);
    expect(returnTxCreates).toHaveLength(2);
    expect(returnTxCreates[0].type).toBe("RETURN");
  });
});
