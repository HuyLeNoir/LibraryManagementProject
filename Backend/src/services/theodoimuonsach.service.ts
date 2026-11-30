import { AppError } from "../utils/appError.js";
import { PaginatedData } from "../types/api.types.js";
import { TheoDoiMuonSachModel, ITheoDoiMuonSachDocument } from "../models/theodoimuonsach.model.js";
import { CreateMuonSachPayload, UpdateMuonSachPayload } from "../types/dto.types.js";
import { TheoDoiMuonSach, TinhTrangMuonSach } from "../types/types.js";
import mongoose, { PipelineStage } from "mongoose";
import { calculateOverdueFee, escapeRegex } from "../utils/utils.js";
import { SachModel } from "../models/sach.model.js";
import { createMuonSachSchema, parsePayload, updateMuonSachSchema } from "../validators/schemas.js";
interface DanhSachMuon {
    DS_Muon: TheoDoiMuonSachChiTiet[];
    pagination: PaginatedData;
}
export interface TheoDoiMuonSachChiTiet extends TheoDoiMuonSach {
    TENDOCGIA?: string;
    TENSACH?: string;
    PHIMUON?: number;
    DONGIA?: number;
}
export const BORROW_CONFIG = {
    DEFAULT_BORROW_FEE: 20000, // Phí mượn mặc định (VNĐ)
    LATE_FEE_PER_DAY: 5000, // Phạt trễ hạn mỗi ngày (VNĐ)
    MAX_BORROW_DAYS: 7,
} as const;
export class TheoDoiMuonSachService {
    static async getAll(
        page = 1,
        limit = 10,
        keyword: string,
        tinhTrangMuonSach: TinhTrangMuonSach | null,
    ): Promise<DanhSachMuon> {
        const skip = (page - 1) * limit;
        const initialMatch: Record<string, unknown> = {};
        if (tinhTrangMuonSach !== null && tinhTrangMuonSach !== undefined) {
            initialMatch.TINHTRANG = tinhTrangMuonSach;
        }
        const postLookupMatch: Record<string, unknown> = {};
        const trimmedKeyword = keyword.trim();
        if (trimmedKeyword.length > 0) {
            const regex = new RegExp(escapeRegex(trimmedKeyword), "i");
            postLookupMatch.$or = [
                { MASACH: trimmedKeyword },
                { MADOCGIA: trimmedKeyword },
                { TENSACH: regex },
                { TENDOCGIA: regex },
            ];
        }
        const pipeline: PipelineStage[] = [
            ...(Object.keys(initialMatch).length > 0 ? [{ $match: initialMatch }] : []),

            {
                $lookup: {
                    from: "saches",
                    localField: "MASACH",
                    foreignField: "MASACH",
                    as: "SACH_MATCHED",
                },
            },
            {
                $unwind: {
                    path: "$SACH_MATCHED",
                    preserveNullAndEmptyArrays: true,
                },
            },
            {
                $lookup: {
                    from: "docgias",
                    localField: "MADOCGIA",
                    foreignField: "MADOCGIA",
                    as: "DOCGIA_MATCHED",
                },
            },
            {
                $unwind: {
                    path: "$DOCGIA_MATCHED",
                    preserveNullAndEmptyArrays: true,
                },
            },
            {
                $project: {
                    _id: 0,
                    MASACH: 1,
                    TENSACH: { $ifNull: ["$SACH_MATCHED.TENSACH", ""] },
                    MADOCGIA: 1,
                    TENDOCGIA: {
                        $trim: {
                            input: {
                                $concat: [
                                    { $ifNull: ["$DOCGIA_MATCHED.HOLOT", ""] },
                                    " ",
                                    { $ifNull: ["$DOCGIA_MATCHED.TEN", ""] },
                                ],
                            },
                        },
                    },
                    PHIMUON: "$SACH_MATCHED.PHIMUON",
                    NGAYMUON: 1,
                    NGAYTRA: { $ifNull: ["$NGAYTRA", null] },
                    TINHTRANG: 1,
                    NGAYDUKIENTRA: 1,
                    NGAYTAOYEUCAU: 1,
                    TONGTIEN: 1,
                    TIENPHAT: 1,

                    createdAt: 1,
                },
            },
            ...(Object.keys(postLookupMatch).length > 0 ? [{ $match: postLookupMatch }] : []),
            {
                $facet: {
                    items: [
                        { $sort: { createdAt: -1 } },
                        { $skip: skip },
                        { $limit: limit },
                        { $project: { createdAt: 0 } },
                    ],
                    totalCount: [{ $count: "total" }],
                },
            },
        ];
        const [result] = await TheoDoiMuonSachModel.aggregate<{
            items: TheoDoiMuonSachChiTiet[];
            totalCount: { total: number }[];
        }>(pipeline);

        const rawDocs = result?.items ?? [];
        const total = result?.totalCount[0]?.total ?? 0;

        return {
            DS_Muon: rawDocs,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        };
    }
    // GET BY ID
    static async getById(MADOCGIA: string, MASACH: string): Promise<TheoDoiMuonSachChiTiet | null> {
        if (!MASACH?.trim() || !MADOCGIA?.trim()) {
            throw new AppError("Không có mã sách hoặc mã đọc giả", 400);
        }
        const pipeline: PipelineStage[] = [
            {
                $match: {
                    MADOCGIA,
                    MASACH,
                },
            },
            {
                $lookup: {
                    from: "saches",
                    localField: "MASACH",
                    foreignField: "MASACH",
                    as: "sach_matched",
                },
            },
            {
                $unwind: {
                    path: "$sach_matched",
                    preserveNullAndEmptyArrays: true,
                },
            },
            {
                $lookup: {
                    from: "docgias",
                    localField: "MADOCGIA",
                    foreignField: "MADOCGIA",
                    as: "docgia_matched",
                },
            },
            {
                $unwind: {
                    path: "$docgia_matched",
                    preserveNullAndEmptyArrays: true,
                },
            },
            {
                $project: {
                    _id: 0,
                    MASACH: 1,
                    TENSACH: { $ifNull: ["$sach_matched.TENSACH", ""] },
                    MADOCGIA: 1,
                    TENDOCGIA: {
                        $trim: {
                            input: {
                                $concat: [
                                    { $ifNull: ["$docgia_matched.HOLOT", ""] },
                                    " ",
                                    { $ifNull: ["$docgia_matched.TEN", ""] },
                                ],
                            },
                        },
                    },
                    NGAYTAOYEUCAU: 1,
                    NGAYMUON: 1,
                    NGAYTRA: { $ifNull: ["$NGAYTRA", null] },
                    TINHTRANG: 1,
                    TIENPHAT: { $ifNull: ["$TIENPHAT", null] },
                },
            },
        ];
        const [result] = await TheoDoiMuonSachModel.aggregate<TheoDoiMuonSachChiTiet>(pipeline);
        return result;
    }
    //Đọc giả xem danh sách mượn của bản thân
    static async getByMaDocGia(
        MADOCGIA: string,
        TINHTRANG: TinhTrangMuonSach | null,
        page = 1,
        limit = 10,
    ): Promise<DanhSachMuon | null> {
        const matchCondition: Record<string, unknown> = { MADOCGIA };
        const skip = (page - 1) * limit;
        if (TINHTRANG !== null) {
            matchCondition.TINHTRANG = TINHTRANG;
        }
        const pipeline: PipelineStage[] = [
            {
                $match: matchCondition,
            },
            { $sort: { createdAt: -1 } },
            { $skip: skip },
            { $limit: limit },
            {
                $lookup: {
                    from: "saches",
                    localField: "MASACH",
                    foreignField: "MASACH",
                    as: "Sach_matched",
                },
            },
            {
                $unwind: {
                    path: "$Sach_matched",
                    preserveNullAndEmptyArrays: true,
                },
            },
            {
                $project: {
                    _id: 0,
                    MADOCGIA: 1,
                    MASACH: 1,
                    NGAYMUON: 1,
                    TINHTRANG: 1,
                    NGAYDUKIENTRA: 1,
                    NGAYTRA: { $ifNull: ["$NGAYTRA", null] },
                    TENSACH: { $ifNull: ["$Sach_matched.TENSACH", ""] },
                    PHIMUON: "$Sach_matched.PHIMUON",
                    DONGIA: "$Sach_matched.DONGIA",
                    TIENPHAT: { $ifNull: ["$TIENPHAT", null] },
                    TONGTIEN: { $ifNull: ["$TONGTIEN", null] },
                },
            },
        ];

        const muon = await TheoDoiMuonSachModel.aggregate<TheoDoiMuonSachChiTiet>(pipeline);
        const total = await TheoDoiMuonSachModel.countDocuments(matchCondition);
        return {
            DS_Muon: muon,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        };
    }
    //transaction
    static async cancelExpired(): Promise<void> {
        const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const session = await mongoose.startSession();
        session.startTransaction();
        try {
            const expiredRecords = await TheoDoiMuonSachModel.find({
                TINHTRANG: TinhTrangMuonSach.ChoNhanSach,
                NGAYDUYET: { $lte: twentyFourHoursAgo },
            }).session(session);
            if (expiredRecords.length === 0) {
                await session.commitTransaction();
            }
            const result = await TheoDoiMuonSachModel.updateMany(
                {
                    TINHTRANG: TinhTrangMuonSach.ChoNhanSach, // Hoặc trạng thái chờ nhận sách
                    NGAYDUYET: { $lte: twentyFourHoursAgo },
                },
                {
                    $set: {
                        TINHTRANG: TinhTrangMuonSach.KhongDenNhanSach,
                    },
                },
            );
            if (!result) {
                throw new AppError(
                    "Phiếu mượn đã thay đổi trạng thái hoặc không thể từ chối duyệt",
                    409,
                );
            }

            const counts = expiredRecords.reduce<Record<string, number>>((acc, r) => {
                acc[r.MASACH] = (acc[r.MASACH] || 0) + 1;
                return acc;
            }, {});

            await SachModel.bulkWrite(
                Object.entries(counts).map(([MASACH, qty]) => ({
                    updateOne: {
                        filter: { MASACH },
                        update: { $inc: { SOQUYEN: qty } },
                    },
                })),
                { session },
            );
            // 4. Neu moi thu thanh cong -> Commit transaction
            await session.commitTransaction();
            if (result.modifiedCount > 0) {
                console.log(
                    `[CronJob] Đã tự động hủy ${result.modifiedCount} phiếu mượn quá hạn 24h.`,
                );
            }
        } catch (error) {
            await session.abortTransaction();
            throw error;
        } finally {
            session.endSession();
        }
    }
    //transaction
    static async setMuonQuaThoiHan(): Promise<void> {
        const now = new Date();
        const result = await TheoDoiMuonSachModel.updateMany(
            {
                TINHTRANG: {
                    $in: [
                        TinhTrangMuonSach.DangMuon,
                        TinhTrangMuonSach.DangMuonQuaThoiHan, // Cập nhật luôn tiền phạt mỗi ngày cho các phiếu đã quá hạn từ trước
                    ],
                }, // Hoặc trạng thái chờ nhận sách
                NGAYDUKIENTRA: { $lt: now },
            },
            [
                {
                    $set: {
                        TINHTRANG: TinhTrangMuonSach.DangMuonQuaThoiHan,
                        TIENPHAT: {
                            $multiply: [
                                {
                                    $max: [
                                        0,
                                        {
                                            $ceil: {
                                                $divide: [
                                                    { $subtract: [now, "$NGAYDUKIENTRA"] },
                                                    1000 * 60 * 60 * 24,
                                                ],
                                            },
                                        },
                                    ],
                                },
                                BORROW_CONFIG.LATE_FEE_PER_DAY,
                            ],
                        },
                    },
                },
            ],
            { updatePipeline: true },
        );
        if (result.modifiedCount > 0) {
            console.log(
                `[CronJob] Đã tự động set ${result.modifiedCount} phiếu mượn đang quá hạn trả.`,
            );
        }
    }
    //DEPRECATED
    static async autoApprove(): Promise<{ approvedCount: number; eligibleReaders: string[] }> {
        const now = new Date();
        const oneMonthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

        // 1. Lấy danh sách MADOCGIA đang có phiếu chờ duyệt
        const pendingReaderIds = await TheoDoiMuonSachModel.distinct("MADOCGIA", {
            TINHTRANG: TinhTrangMuonSach.DangChoDuyet,
        });

        if (pendingReaderIds.length === 0) {
            return { approvedCount: 0, eligibleReaders: [] };
        }

        // 2. Gom nhóm lịch sử mượn của các độc giả này để lọc người đủ điều kiện
        const eligibleStats = await TheoDoiMuonSachModel.aggregate<{ _id: string }>([
            {
                $match: {
                    MADOCGIA: { $in: pendingReaderIds },
                },
            },
            {
                $group: {
                    _id: "$MADOCGIA",
                    // Đếm tổng số sách đã trả thành công (đúng hạn + quá hạn trước đó)
                    totalReturned: {
                        $sum: {
                            $cond: [
                                {
                                    $in: [
                                        "$TINHTRANG",
                                        [TinhTrangMuonSach.DaTra, TinhTrangMuonSach.TraQuaThoiHan],
                                    ],
                                },
                                1,
                                0,
                            ],
                        },
                    },
                    // Đếm số vi phạm quá hạn trong 1 tháng gần nhất
                    recentOverdueCount: {
                        $sum: {
                            $cond: [
                                {
                                    $or: [
                                        // Đã trả trễ HOẶC làm hư/mất sách trong 30 ngày qua
                                        {
                                            $and: [
                                                {
                                                    $in: [
                                                        "$TINHTRANG",
                                                        [
                                                            TinhTrangMuonSach.TraQuaThoiHan,
                                                            TinhTrangMuonSach.SachHuHongHoacMat,
                                                        ],
                                                    ],
                                                },
                                                { $gte: ["$NGAYTRA", oneMonthAgo] },
                                            ],
                                        },
                                        // Đang mượn sách quá thời hạn
                                        {
                                            $eq: [
                                                "$TINHTRANG",

                                                TinhTrangMuonSach.DangMuonQuaThoiHan,
                                            ],
                                        },
                                    ],
                                },
                                1,
                                0,
                            ],
                        },
                    },
                },
            },
            {
                $match: {
                    totalReturned: { $gte: 3 },
                    recentOverdueCount: 0,
                },
            },
        ]);

        const eligibleReaders = eligibleStats.map((item) => item._id);

        if (eligibleReaders.length === 0) {
            return { approvedCount: 0, eligibleReaders: [] };
        }
        const updateResult = await TheoDoiMuonSachModel.updateMany(
            {
                MADOCGIA: { $in: eligibleReaders },
                TINHTRANG: TinhTrangMuonSach.DangChoDuyet,
            },
            {
                $set: {
                    TINHTRANG: TinhTrangMuonSach.ChoNhanSach,
                    NGAYDUYET: now,
                },
            },
        );
        console.log(`Đã tự động duyệt ${updateResult.modifiedCount}`);
        return {
            approvedCount: updateResult.modifiedCount,
            eligibleReaders,
        };
    }
    private static async isEligibleForAutoApprove(
        MADOCGIA: string,
        session: mongoose.ClientSession,
    ): Promise<boolean> {
        const oneMonthAgo = new Date();
        oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);

        const [stats] = await TheoDoiMuonSachModel.aggregate<{
            soSachDaTra: number;
            soLoiTrong1Thang: number;
        }>([
            { $match: { MADOCGIA } },
            {
                $group: {
                    _id: null,
                    // Tổng số sách đã trả (cả đúng hạn và quá hạn) >= 3
                    soSachDaTra: {
                        $sum: {
                            $cond: [
                                {
                                    $in: [
                                        "$TINHTRANG",
                                        [TinhTrangMuonSach.DaTra, TinhTrangMuonSach.TraQuaThoiHan],
                                    ],
                                },
                                1,
                                0,
                            ],
                        },
                    },
                    // Số lỗi trong 1 tháng = trả trễ + làm hư hỏng/mất
                    soLoiTrong1Thang: {
                        $sum: {
                            $cond: [
                                {
                                    $and: [
                                        {
                                            $in: [
                                                "$TINHTRANG",
                                                [
                                                    TinhTrangMuonSach.TraQuaThoiHan,
                                                    TinhTrangMuonSach.SachHuHongHoacMat,
                                                ],
                                            ],
                                        },
                                        { $gte: ["$NGAYTRA", oneMonthAgo] },
                                    ],
                                },
                                1,
                                0,
                            ],
                        },
                    },
                },
            },
        ]).session(session);

        if (!stats) {
            return false; // Độc giả mới chưa có lịch sử mượn trả
        }

        return stats.soSachDaTra >= 3 && stats.soLoiTrong1Thang < 3;
    }
    //transaction: done
    static async approve(MADOCGIA: string, MASACH: string) {
        const maDocGia = MADOCGIA?.trim() ?? "";
        const maSach = MASACH?.trim() ?? "";
        // 2. Cap nhat phieu muon sang trang thai ChoNhanSach

        const updatedRequest = await TheoDoiMuonSachModel.findOneAndUpdate(
            {
                MADOCGIA: maDocGia,
                MASACH: maSach,
                TINHTRANG: TinhTrangMuonSach.DangChoDuyet,
            },
            {
                $set: {
                    TINHTRANG: TinhTrangMuonSach.ChoNhanSach,
                    NGAYDUYET: new Date(),
                },
            },
            {
                new: true,
                runValidators: true,
            },
        );

        if (!updatedRequest) {
            throw new AppError("Phiêu mượn không tồn tại hoặc không ở trạng thái chờ duyệt", 404);
        }
        return updatedRequest;
    }
    static async reject(MADOCGIA: string, MASACH: string) {
        const maDocGia = MADOCGIA?.trim() ?? "";
        const maSach = MASACH?.trim() ?? "";

        const session = await mongoose.startSession();
        session.startTransaction();
        try {
            const updatedRequest = await TheoDoiMuonSachModel.findOneAndUpdate(
                {
                    MADOCGIA: maDocGia,
                    MASACH: maSach,
                    TINHTRANG: TinhTrangMuonSach.DangChoDuyet,
                },
                {
                    $set: {
                        TINHTRANG: TinhTrangMuonSach.TuChoi,
                        NGAYDUYET: new Date(),
                    },
                },
                {
                    new: true,
                    runValidators: true,
                    session,
                },
            );

            if (!updatedRequest) {
                throw new AppError(
                    "Phiêu mượn không tồn tại hoặc không ở trạng thái chờ duyệt",
                    404,
                );
            }
            const updatedBook = await SachModel.findOneAndUpdate(
                { MASACH: maSach },
                { $inc: { SOQUYEN: 1 } },
                {
                    new: true,
                    session,
                },
            );
            if (!updatedBook) {
                throw new AppError("Số lượng sách đã hết hoặc không tồn tại mã sách", 400);
            }
            await session.commitTransaction();
            return updatedRequest;
        } catch (error) {
            await session.abortTransaction();
            throw error;
        } finally {
            await session.endSession();
        }
    }
    static async receive(MADOCGIA: string, MASACH: string) {
        const maDocGia = MADOCGIA?.trim() ?? "";
        const maSach = MASACH?.trim() ?? "";
        // 2. Cap nhat phieu muon sang trang thai ChoNhanSach
        const now = new Date();
        const updatedRequest = await TheoDoiMuonSachModel.findOneAndUpdate(
            {
                MADOCGIA: maDocGia,
                MASACH: maSach,
                TINHTRANG: TinhTrangMuonSach.ChoNhanSach,
            },
            {
                $set: {
                    TINHTRANG: TinhTrangMuonSach.DangMuon,
                    NGAYMUON: now,
                    NGAYDUKIENTRA: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
                },
            },
            {
                new: true,
                runValidators: true,
            },
        );

        if (!updatedRequest) {
            throw new AppError(
                "Phiêu mượn không tồn tại hoặc không ở trạng thái chờ nhận sách",
                404,
            );
        }
        return updatedRequest;
    }
    //transaction: done
    static async confirmReturnBook(MADOCGIA: string, MASACH: string, MatOrHong: boolean) {
        const NGAYTRA = new Date();
        const allowedStatuses = [TinhTrangMuonSach.DangMuon, TinhTrangMuonSach.DangMuonQuaThoiHan];

        const session = await mongoose.startSession();
        session.startTransaction();
        try {
            const [current] = await TheoDoiMuonSachModel.aggregate([
                { $match: { MADOCGIA, MASACH, TINHTRANG: { $in: allowedStatuses } } },
                {
                    $lookup: {
                        from: SachModel.collection.name,
                        localField: "MASACH",
                        foreignField: "MASACH",
                        as: "matched_sach",
                    },
                },
                {
                    $unwind: {
                        path: "$matched_sach",
                        preserveNullAndEmptyArrays: true,
                    },
                },
                {
                    $project: {
                        MASACH: 1,
                        NGAYDUKIENTRA: 1,
                        DONGIA: "$matched_sach.DONGIA",
                    },
                },
            ]);
            if (!current) {
                throw new AppError("Không tìm thấy mã đọc giả và mã sách", 404);
            }
            if (!current.NGAYDUKIENTRA) {
                throw new AppError("Phiếu mượn chưa có ngày dự kiến trả", 400);
            }
            const sach = await SachModel.findOne({ MASACH: current.MASACH }).session(session);
            if (!sach) {
                throw new AppError("Không tìm thấy thông tin sách", 404);
            }

            const phiMuon = sach.PHIMUON ?? BORROW_CONFIG.DEFAULT_BORROW_FEE;
            const NGAYDUKIENTRA = current.NGAYDUKIENTRA as Date;
            let newState = "";
            if (MatOrHong) {
                newState = TinhTrangMuonSach.SachHuHongHoacMat;
            } else {
                newState =
                    NGAYTRA.getTime() > NGAYDUKIENTRA.getTime()
                        ? TinhTrangMuonSach.TraQuaThoiHan
                        : TinhTrangMuonSach.DaTra;
            }

            const donGia = Number(current.DONGIA ?? 0);
            const tienPhat = MatOrHong
                ? donGia +
                  calculateOverdueFee(NGAYDUKIENTRA, NGAYTRA, BORROW_CONFIG.LATE_FEE_PER_DAY)
                : calculateOverdueFee(NGAYDUKIENTRA, NGAYTRA, BORROW_CONFIG.LATE_FEE_PER_DAY);
            const tongTien = phiMuon + tienPhat;

            const updated = await TheoDoiMuonSachModel.findOneAndUpdate(
                {
                    _id: current._id,
                    TINHTRANG: { $in: allowedStatuses },
                },
                {
                    $set: {
                        TINHTRANG: newState,
                        TIENPHAT: tienPhat,
                        TONGTIEN: tongTien,
                        NGAYTRA,
                    },
                },
                {
                    new: true,
                    runValidators: true,
                    session,
                },
            );

            if (!updated) {
                throw new AppError("Phiếu mượn đã thay đổi trạng thái hoặc không thể duyệt", 409);
            }

            if (!MatOrHong) {
                const updatedBook = await SachModel.findOneAndUpdate(
                    { MASACH },
                    { $inc: { SOQUYEN: 1 } },
                    { new: true, session },
                );

                if (!updatedBook) {
                    throw new AppError("Không tìm thấy mã sách trong kho để hoàn trả", 404);
                }
            }

            // 4. Neu moi thu thanh cong -> Commit transaction
            await session.commitTransaction();
            return updated;
        } catch (error) {
            await session.abortTransaction();
            throw error;
        } finally {
            session.endSession();
        }
    }
    static toTheoDoiMuonSachDTO(doc: ITheoDoiMuonSachDocument): {
        MADOCGIA: string;
        MASACH: string;
        TINHTRANG: TinhTrangMuonSach;
        NGAYTAOYEUCAU: string | Date;
    } {
        return {
            MADOCGIA: doc.MADOCGIA,
            MASACH: doc.MASACH,
            TINHTRANG: doc.TINHTRANG,
            NGAYTAOYEUCAU: doc.NGAYTAOYEUCAU,
        };
    }
    static async create(data: CreateMuonSachPayload): Promise<{
        MADOCGIA: string;
        MASACH: string;
    }> {
        const parsed = parsePayload(createMuonSachSchema, data);
        const MASACH = parsed.MASACH;
        const MADOCGIA = parsed.MADOCGIA;
        const session = await mongoose.startSession();
        session.startTransaction();
        try {
            const activeStatuses = [
                TinhTrangMuonSach.DangChoDuyet,
                TinhTrangMuonSach.ChoNhanSach,
                TinhTrangMuonSach.DangMuon,
                TinhTrangMuonSach.DangMuonQuaThoiHan,
            ];

            // 1. Chặn nếu đang giữ sách quá hạn bất kỳ HOẶC đang mượn/chờ cuốn này
            const blockedRecord = await TheoDoiMuonSachModel.findOne({
                MADOCGIA,
                $or: [
                    { TINHTRANG: TinhTrangMuonSach.DangMuonQuaThoiHan },
                    { MASACH, TINHTRANG: { $in: activeStatuses } },
                ],
            }).session(session);

            if (blockedRecord) {
                if (blockedRecord.TINHTRANG === TinhTrangMuonSach.DangMuonQuaThoiHan) {
                    throw new AppError(
                        "Bạn đang có sách mượn quá hạn, vui lòng trả sách trước khi mượn thêm!",
                        400,
                    );
                }
                throw new AppError("Bạn chưa trả sách này!", 400);
            }

            // 2. Kiểm tra điều kiện tự động duyệt ngay lập tức
            const canAutoApprove = await TheoDoiMuonSachService.isEligibleForAutoApprove(
                MADOCGIA,
                session,
            );
            const now = new Date();

            // 3. Tạo phiếu mượn với trạng thái tương ứng
            const [created] = await TheoDoiMuonSachModel.create(
                [
                    {
                        MADOCGIA,
                        MASACH,
                        TINHTRANG: canAutoApprove
                            ? TinhTrangMuonSach.ChoNhanSach
                            : TinhTrangMuonSach.DangChoDuyet,
                        NGAYTAOYEUCAU: now,
                        ...(canAutoApprove ? { NGAYDUYET: now } : {}),
                    },
                ],
                { session },
            );

            // 4. Trừ số lượng sách trong kho
            const updateSach = await SachModel.findOneAndUpdate(
                { MASACH, SOQUYEN: { $gt: 0 } },
                { $inc: { SOQUYEN: -1 } },
                {
                    new: true,
                    runValidators: true,
                    session,
                },
            );

            if (!updateSach) {
                throw new AppError("Sách đã hết hoặc không tồn tại mã sách", 400);
            }

            await session.commitTransaction();
            return TheoDoiMuonSachService.toTheoDoiMuonSachDTO(created);
        } catch (error) {
            await session.abortTransaction();
            throw error;
        } finally {
            await session.endSession();
        }
    } //DEPRECATED
    static async getExpired(page = 1, limit = 10, keyword: string): Promise<DanhSachMuon | null> {
        const skip = (page - 1) * limit;
        const conditions: Record<string, unknown>[] = [];
        const trimmedKeyword = keyword.trim();
        const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
        const postLookupMatch: Record<string, unknown> = {};
        if (trimmedKeyword.length > 0) {
            const regex = new RegExp(escapeRegex(trimmedKeyword), "i");
            postLookupMatch.$or = [
                { MASACH: trimmedKeyword },
                { MADOCGIA: trimmedKeyword },
                { TENSACH: regex },
                { TENDOCGIA: regex },
            ];
        }
        const pipeline: PipelineStage[] = [
            {
                $match: {
                    NGAYTRA: { $ne: null },
                    NGAYMUON: { $ne: null },
                    $expr: {
                        $gt: ["$NGAYTRA", { $add: ["$NGAYMUON", SEVEN_DAYS_MS] }],
                    },
                },
            },

            {
                $lookup: {
                    from: "saches",
                    localField: "MASACH",
                    foreignField: "MASACH",
                    as: "SACH_MATCHED",
                },
            },
            {
                $unwind: {
                    path: "$SACH_MATCHED",
                    preserveNullAndEmptyArrays: true,
                },
            },
            {
                $lookup: {
                    from: "docgias",
                    localField: "MADOCGIA",
                    foreignField: "MADOCGIA",
                    as: "DOCGIA_MATCHED",
                },
            },
            {
                $unwind: {
                    path: "$DOCGIA_MATCHED",
                    preserveNullAndEmptyArrays: true,
                },
            },
            {
                $project: {
                    _id: 0,
                    MASACH: 1,
                    TENSACH: { $ifNull: ["$SACH_MATCHED.TENSACH", ""] },
                    MADOCGIA: 1,
                    TENDOCGIA: {
                        $trim: {
                            input: {
                                $concat: [
                                    { $ifNull: ["$DOCGIA_MATCHED.HOLOT", ""] },
                                    " ",
                                    { $ifNull: ["$DOCGIA_MATCHED.TEN", ""] },
                                ],
                            },
                        },
                    },
                    NGAYMUON: 1,
                    NGAYTRA: { $ifNull: ["$NGAYTRA", null] },
                    TINHTRANG: 1,
                    createdAt: 1,
                },
            },
            ...(Object.keys(postLookupMatch).length > 0 ? [{ $match: postLookupMatch }] : []),
            {
                $facet: {
                    items: [
                        { $sort: { createdAt: -1 } },
                        { $skip: skip },
                        { $limit: limit },
                        { $project: { createdAt: 0 } },
                    ],
                    totalCount: [{ $count: "total" }],
                },
            },
        ];
        const [result] = await TheoDoiMuonSachModel.aggregate<{
            items: TheoDoiMuonSachChiTiet[];
            totalCount: { total: number }[];
        }>(pipeline);

        const muon = result?.items ?? [];
        const total = result?.totalCount[0]?.total ?? 0;
        return {
            DS_Muon: muon,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        };
    }

    // UPDATE
    static async update(
        MADOCGIA: string,
        MASACH: string,
        data: UpdateMuonSachPayload,
    ): Promise<Omit<TheoDoiMuonSach, "_id"> | null> {
        const parsed = parsePayload(updateMuonSachSchema, data);
        return await TheoDoiMuonSachModel.findOneAndUpdate({ MADOCGIA, MASACH }, parsed, {
            returnDocument: "after", // Trả về document sau khi đã update
            runValidators: true, // Kiểm tra validate schema khi update
        });
    }

    // DELETE
    static async delete(
        MASACH: string,
        MADOCGIA: string,
    ): Promise<Omit<TheoDoiMuonSach, "_id"> | null> {
        return await TheoDoiMuonSachModel.findOneAndDelete({ MADOCGIA, MASACH });
    }
}
