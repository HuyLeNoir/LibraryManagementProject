import { ThongKeService } from "../services/thongke.service.js";
import { Request, Response, NextFunction } from "express";
import { ApiResponse } from "../types/api.types.js";
import { BookStockpile, KPICard, ThongTinSach } from "../types/types.js";
import { AppError } from "../utils/appError.js";
import type { DoanhThuTheoThang } from "../services/thongke.service.js";
export class ThongKeController {
    // GET thong-ke/doanh-thu-theo-thang
    static getThongKeDoanhThuTheoThang = async (
        req: Request,
        res: Response<ApiResponse<DoanhThuTheoThang[]>>,
        next: NextFunction,
    ): Promise<void> => {
        try {
            const result = await ThongKeService.thongKeDoanhThuTheoThang();
            res.status(200).json({
                success: true,
                message: "Lấy thống kê doanh thu thành công",
                data: result,
            });
        } catch (error) {
            next(error);
        }
    };

    // GET thong-ke/kpi
    static getThongKeKPI = async (
        req: Request,
        res: Response<ApiResponse<KPICard>>,
        next: NextFunction,
    ): Promise<void> => {
        try {
            const result = await ThongKeService.thongKeKPI();
            res.status(200).json({
                success: true,
                message: "Lấy chỉ số thành công",
                data: result,
            });
        } catch (error) {
            next(error);
        }
    };
    //GET thong-ke/top/:period
    static getThongKeTop5MuonTraSach = async (
        req: Request,
        res: Response<ApiResponse<ThongTinSach[]>>,
        next: NextFunction,
    ): Promise<void> => {
        try {
            const validPeriod = ["30", "60", "90"];
            const rawPeriod = req.params.period;
            if (!validPeriod.includes(String(rawPeriod) ?? "")) {
                throw new AppError("Params không phù hợp", 404);
            }
            const period = rawPeriod !== undefined ? Number(rawPeriod) : 30;
            const result = await ThongKeService.thongKeTop5MuonTraSach(period);
            res.status(200).json({
                success: true,
                message: "Lấy chỉ số thành công",
                data: result,
            });
        } catch (error) {
            next(error);
        }
    };

    //GET thong-ke/stockpile
    static async getThongKeStockpile(req: Request, res: Response, next: NextFunction) {
        try {
            const page = Number(req.query.page) || 1;
            const limit = Number(req.query.limit) || 10;

            const data = await ThongKeService.thongKeStockpile(page, limit);
            return res.status(200).json({
                success: true,
                data: data.data,
                pagination: data.pagination,
            });
        } catch (error) {
            next(error);
        }
    }
}
