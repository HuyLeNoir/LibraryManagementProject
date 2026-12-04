import { SachModel } from "../models/sach.model.js";
import { TheoDoiMuonSachModel } from "../models/theodoimuonsach.model.js";
import { PaginatedData } from "../types/api.types.js";
import { BookStockpile, KPICard, ThongTinSach, TinhTrangMuonSach } from "../types/types.js";

export interface DoanhThuTheoThang {
    NAM: number;
    THANG: number;
    DOANHTHU: number;
}

export class ThongKeService {
    static async thongKeDoanhThuTheoThang(): Promise<DoanhThuTheoThang[]> {
        const now = new Date();
        const startDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1));
        const endDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
        const monthlyRevenue = await TheoDoiMuonSachModel.aggregate<{
            _id: string;
            doanhThu: number;
        }>([
            {
                $match: {
                    NGAYTRA: { $gte: startDate, $lt: endDate },
                    TONGTIEN: { $type: "number" },
                },
            },
            {
                $group: {
                    _id: {
                        $dateToString: {
                            format: "%Y-%m",
                            date: "$NGAYTRA",
                            timezone: "UTC",
                        },
                    },
                    doanhThu: { $sum: "$TONGTIEN" },
                },
            },
        ]);
        const revenueByMonth = new Map(
            monthlyRevenue.map(({ _id, doanhThu }) => [_id, doanhThu]),
        );

        return Array.from({ length: 12 }, (_, index) => {
            const month = new Date(Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth() + index, 1));
            const key = `${month.getUTCFullYear()}-${String(month.getUTCMonth() + 1).padStart(2, "0")}`;

            return {
                NAM: month.getUTCFullYear(),
                THANG: month.getUTCMonth() + 1,
                DOANHTHU: revenueByMonth.get(key) ?? 0,
            };
        });
    }

    static async thongKeKPI(): Promise<KPICard> {
        const [
            totalStockpile,
            totalBooks,
            pendingCount,
            waitForCustomerCount,
            borrowingCount,
            overdueCount,
        ] = await Promise.all([
            SachModel.aggregate([
                {
                    $group: {
                        _id: null, // Gom tất cả document vào 1 nhóm duy nhất
                        tongSoQuyen: { $sum: "$SOQUYEN" }, // Dấu $ trước tên field để lấy giá trị của field đó
                    },
                },
            ]),
            SachModel.countDocuments(),
            TheoDoiMuonSachModel.countDocuments({ TINHTRANG: TinhTrangMuonSach.DangChoDuyet }),
            TheoDoiMuonSachModel.countDocuments({ TINHTRANG: TinhTrangMuonSach.ChoNhanSach }),
            TheoDoiMuonSachModel.countDocuments({
                TINHTRANG: {
                    $in: [TinhTrangMuonSach.DangMuon, TinhTrangMuonSach.DangMuonQuaThoiHan],
                },
            }),

            TheoDoiMuonSachModel.countDocuments({
                TINHTRANG: TinhTrangMuonSach.DangMuonQuaThoiHan,
            }),
        ]);

        const tongSoQuyen = totalStockpile[0]?.tongSoQuyen ?? 0;
        return {
            TongSoDauSach: totalBooks,
            TongSoSachSanCo: tongSoQuyen,
            SoSachDangChoMuon: borrowingCount,
            SoYeuCauChoDuyet: pendingCount,
            SoSachDangChoNhan: waitForCustomerCount,
            SoSachQuaHanTra: overdueCount,
        };
    }
    static async thongKeTop5MuonTraSach(period_day: number): Promise<ThongTinSach[]> {
        const MS_PER_DAY = 24 * 60 * 60 * 1000; // 86.400.000 ms
        const startTime = new Date(Date.now() - period_day * MS_PER_DAY);
        const top5Books = await TheoDoiMuonSachModel.aggregate([
            {
                $match: {
                    NGAYMUON: {
                        $gt: startTime,
                    },
                    TINHTRANG: {
                        $in: [
                            TinhTrangMuonSach.DangMuon,
                            TinhTrangMuonSach.DangMuonQuaThoiHan,
                            TinhTrangMuonSach.DaTra,
                            TinhTrangMuonSach.TraQuaThoiHan,
                        ],
                    },
                },
            },
            {
                $group: {
                    _id: "$MASACH",
                    soLuotMuon: { $sum: 1 },
                },
            },
            { $sort: { soLuotMuon: -1 } },
            { $limit: 5 },
            {
                $lookup: {
                    from: SachModel.collection.name, // Tự động lấy đúng tên collection trong DB (tránh gõ nhầm)
                    localField: "_id", // Giá trị MASACH từ bước $group
                    foreignField: "MASACH", // Trường MASACH bên bảng Sách
                    as: "sach",
                },
            },
            {
                $unwind: {
                    path: "$sach",
                    preserveNullAndEmptyArrays: true,
                },
            },
            {
                $project: {
                    _id: 0,
                    MASACH: "$_id",
                    SOLUOTMUON: "$soLuotMuon",
                    TENSACH: "$sach.TENSACH",
                    TACGIA: "$sach.TACGIA",
                    BIASACH: "$sach.BIASACH",
                    SOQUYEN: "$sach.SOQUYEN",
                },
            },
        ]);
        return top5Books;
    }
    static async thongKeStockpile(
        page = 1,
        limit = 10,
    ): Promise<{ data: BookStockpile[]; pagination: PaginatedData }> {
        const safePage = Math.max(1, Number(page) || 1);
        const safeLimit = Math.max(1, Number(limit) || 10);
        const skip = (safePage - 1) * safeLimit;

        const [total, items] = await Promise.all([
            SachModel.countDocuments(),
            SachModel.aggregate<BookStockpile>([
                { $sort: { MASACH: 1 } },
                { $skip: skip },
                { $limit: safeLimit },
                {
                    $lookup: {
                        from: TheoDoiMuonSachModel.collection.name,
                        let: { maSach: "$MASACH" },
                        pipeline: [
                            {
                                $match: {
                                    $expr: { $eq: ["$MASACH", "$$maSach"] },
                                    TINHTRANG: {
                                        $in: [
                                            TinhTrangMuonSach.DangChoDuyet,
                                            TinhTrangMuonSach.DangMuon,
                                            TinhTrangMuonSach.DangMuonQuaThoiHan,
                                        ],
                                    },
                                },
                            },
                            { $count: "count" },
                        ],
                        as: "dangGiuInfo",
                    },
                },
                {
                    $addFields: {
                        soLuotDangMuon: {
                            $ifNull: [{ $arrayElemAt: ["$dangGiuInfo.count", 0] }, 0],
                        },
                    },
                },
                {
                    $project: {
                        _id: 0,
                        MASACH: 1,
                        TENSACH: 1,
                        SOQUYENTRENKE: "$SOQUYEN",
                        SOLUONGDANGMUON: "$soLuotDangMuon",
                        TONGSACHHIENCO: {
                            $add: [{ $ifNull: ["$SOQUYEN", 0] }, "$soLuotDangMuon"],
                        },
                    },
                },
            ]),
        ]);

        return {
            data: items,
            pagination: {
                page: safePage,
                limit: safeLimit,
                total,
                totalPages: Math.ceil(total / safeLimit),
            },
        };
    }
}
