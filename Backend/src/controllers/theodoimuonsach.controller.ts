import { Request, Response, NextFunction } from "express";
import { ApiResponse } from "../types/api.types.js";
import { AppError } from "../utils/appError.js";
import {
    BORROW_CONFIG,
    TheoDoiMuonSachService,
    TheoDoiMuonSachChiTiet,
} from "../services/theodoimuonsach.service.js";
import { CreateMuonSachPayload, UpdateMuonSachPayload } from "../types/dto.types.js";
import { TheoDoiMuonSach, TinhTrangMuonSach } from "../types/types.js";
import { isEnumValue } from "../utils/utils.js";

export class TheoDoiMuonSachController {
    static getBorrowConfig(
        _req: Request,
        res: Response<ApiResponse<typeof BORROW_CONFIG>>,
    ): void {
        res.status(200).json({
            success: true,
            message: "Lấy cấu hình mượn sách thành công",
            data: BORROW_CONFIG,
        });
    }

    // GET /api/theo-doi-muon-sach
    static async GetAll(
        req: Request<
            {},
            {},
            {},
            { page?: string; limit?: string; keyword?: string; tinhtrang?: string }
        >,
        res: Response<ApiResponse<TheoDoiMuonSachChiTiet[]>>,
        next: NextFunction,
    ): Promise<void> {
        try {
            const keyword = typeof req.query.keyword === "string" ? req.query.keyword.trim() : "";
            const tinhtrang = isEnumValue(TinhTrangMuonSach, req.query.tinhtrang)
                ? req.query.tinhtrang
                : null;
            const parsedPage =
                typeof req.query.page === "string" ? parseInt(req.query.page, 10) : NaN;
            const page = Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;

            const parsedLimit =
                typeof req.query.limit === "string" ? parseInt(req.query.limit, 10) : NaN;
            const limit = Number.isInteger(parsedLimit) && parsedLimit > 0 ? parsedLimit : 10;

            const result = await TheoDoiMuonSachService.getAll(page, limit, keyword, tinhtrang);

            res.status(200).json({
                success: true,
                message: "Lấy danh sách theo dõi mượn sách thành công",
                data: result.DS_Muon,
                pagination: result.pagination,
            });
        } catch (error) {
            next(error);
        }
    }

    // GET /api/theo-doi-muon-sach/
    static async GetExpired(
        req: Request<{}, {}, {}, { page?: string; limit?: string; keyword?: string }>,
        res: Response<ApiResponse<TheoDoiMuonSachChiTiet[]>>,
        next: NextFunction,
    ): Promise<void> {
        try {
            const keyword = typeof req.query.keyword === "string" ? req.query.keyword.trim() : "";
            const page = parseInt(req.query.page as string, 10) || 1;
            const limit = parseInt(req.query.limit as string, 10) || 10;

            const result = await TheoDoiMuonSachService.getExpired(page, limit, keyword);

            res.status(200).json({
                success: true,
                message: "Lấy danh sách mượn sách trễ hạn thành công",
                data: result?.DS_Muon ?? [],
                pagination: result?.pagination,
            });
        } catch (error) {
            next(error);
        }
    }

    // GET /api/:maDocGia/danh-sach-muon
    static async GetByMaDocGia(
        req: Request<
            { maDocGia: string },
            {},
            {},
            { tinhtrang?: string; page?: string; limit?: string }
        >,
        res: Response<ApiResponse<TheoDoiMuonSachChiTiet[]>>,
        next: NextFunction,
    ): Promise<void> {
        try {
            const { maDocGia } = req.params;
            if (!(req.user.MADG === maDocGia)) {
                throw new AppError("Bạn không thể xem lịch sử mượn của người khác", 403);
            }
            const tinhTrang = isEnumValue(TinhTrangMuonSach, req.query.tinhtrang)
                ? req.query.tinhtrang
                : null;
            const parsedPage =
                typeof req.query.page === "string" ? parseInt(req.query.page, 10) : NaN;
            const page = Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;

            const parsedLimit =
                typeof req.query.limit === "string" ? parseInt(req.query.limit, 10) : NaN;
            const limit = Number.isInteger(parsedLimit) && parsedLimit > 0 ? parsedLimit : 10;
            const result = await TheoDoiMuonSachService.getByMaDocGia(
                maDocGia,
                tinhTrang,
                page,
                limit,
            );

            res.status(200).json({
                success: true,
                message: `Lấy danh sách mượn sách của đọc giả ${maDocGia} thành công`,
                data: result?.DS_Muon ?? [],
                pagination: result?.pagination,
            });
        } catch (error) {
            next(error);
        }
    }

    // GET /api/theo-doio-muon-sach/:maDocGia/:maSach
    static async GetById(
        req: Request<{ maDocGia: string; maSach: string }>,
        res: Response<ApiResponse<TheoDoiMuonSach | null>>,
        next: NextFunction,
    ): Promise<void> {
        try {
            const { maDocGia, maSach } = req.params;
            const result = await TheoDoiMuonSachService.getById(maDocGia, maSach);

            res.status(200).json({
                success: true,
                message: `Lấy thông tin phiếu mượn (${maDocGia}, ${maSach}) thành công`,
                data: result,
            });
        } catch (error) {
            next(error);
        }
    }

    // POST /api/muon-sach (docgia) //tao phieu muon
    static async create(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const data = TheoDoiMuonSachController.parseToCreateMuonSachPayload(req.body);
            if (data.TINHTRANG !== TinhTrangMuonSach.DangChoDuyet) {
                data.TINHTRANG = TinhTrangMuonSach.DangChoDuyet;
            }
            const created = await TheoDoiMuonSachService.create(data);

            res.status(201).json({
                success: true,
                message: "Tạo phiếu mượn sách thành công",
                data: created,
            });
        } catch (error) {
            next(error);
        }
    }
    // PUT /api/muon-sach/:maDocGia/:maSach
    static async update(
        req: Request<{ maDocGia: string; maSach: string }>,
        res: Response,
        next: NextFunction,
    ): Promise<void> {
        try {
            const { maDocGia, maSach } = req.params;
            const data = TheoDoiMuonSachController.parseToUpdateMuonSachPayload(req.body);
            const updated = await TheoDoiMuonSachService.update(maDocGia, maSach, data);

            res.status(200).json({
                success: true,
                message: "Cập nhật phiếu mượn sách thành công",
                data: updated,
            });
        } catch (error) {
            next(error);
        }
    }
    // PUT /api/muon-sach/:maDocGia/:maSach/approve
    static async approve(
        req: Request<{ maDocGia: string; maSach: string }>,
        res: Response,
        next: NextFunction,
    ): Promise<void> {
        try {
            const { maDocGia, maSach } = req.params;
            if (!maDocGia || !maSach) {
                throw new AppError("Mã đọc giả và mã sách không được rỗng");
            }
            const updated = await TheoDoiMuonSachService.approve(maDocGia, maSach);

            res.status(200).json({
                success: true,
                message: "Cập nhật phiếu mượn sách thành công",
                data: updated,
            });
        } catch (error) {
            next(error);
        }
    }
    // PUT /api/muon-sach/:maDocGia/:maSach/recieve

    static async receive(
        req: Request<{ maDocGia: string; maSach: string }>,
        res: Response,
        next: NextFunction,
    ): Promise<void> {
        try {
            const { maDocGia, maSach } = req.params;
            if (!maDocGia || !maSach) {
                throw new AppError("Mã đọc giả và mã sách không được rỗng");
            }
            const updated = await TheoDoiMuonSachService.receive(maDocGia, maSach);

            res.status(200).json({
                success: true,
                message: "Cập nhật phiếu mượn sách thành công",
                data: updated,
            });
        } catch (error) {
            next(error);
        }
    }
    // PUT /api/muon-sach/:maDocGia/:maSach/reject

    static async reject(
        req: Request<{ maDocGia: string; maSach: string }>,
        res: Response,
        next: NextFunction,
    ): Promise<void> {
        try {
            const { maDocGia, maSach } = req.params;
            if (!maDocGia || !maSach) {
                throw new AppError("Mã đọc giả và mã sách không được rỗng");
            }
            const updated = await TheoDoiMuonSachService.reject(maDocGia, maSach);

            res.status(200).json({
                success: true,
                message: "Cập nhật phiếu mượn sách thành công",
                data: updated,
            });
        } catch (error) {
            next(error);
        }
    }
    // PUT /api/muon-sach/:maDocGia/:maSach/return
    static async returnBook(
        req: Request<
            { maDocGia: string; maSach: string },
            unknown,
            unknown,
            { huhong_matsach?: string }
        >,
        res: Response,
        next: NextFunction,
    ): Promise<void> {
        try {
            const { maDocGia, maSach } = req.params;
            const isHuHongMatSach = req.query.huhong_matsach === "true";
            const updated = await TheoDoiMuonSachService.confirmReturnBook(
                maDocGia,
                maSach,
                isHuHongMatSach,
            );

            res.status(200).json({
                success: true,
                message: "Cập nhật phiếu mượn sách thành công",
                data: updated,
            });
        } catch (error) {
            next(error);
        }
    } // DELETE /api/muon-sach/:maDocGia/:maSach
    static async delete(
        req: Request<{ maDocGia: string; maSach: string }>,
        res: Response,
        next: NextFunction,
    ): Promise<void> {
        try {
            const { maDocGia, maSach } = req.params;
            // Lưu ý thứ tự tham số ở service hiện tại là (MASACH, MADOCGIA)
            const deleted = await TheoDoiMuonSachService.delete(maSach, maDocGia);

            res.status(200).json({
                success: true,
                message: "Xóa phiếu mượn sách thành công",
                data: deleted,
            });
        } catch (error) {
            next(error);
        }
    }

    private static parseToCreateMuonSachPayload(body: unknown): CreateMuonSachPayload {
        if (!body || typeof body !== "object") {
            throw new AppError("Dữ liệu tạo phiếu mượn không hợp lệ", 400);
        }
        return body as CreateMuonSachPayload;
    }

    private static parseToUpdateMuonSachPayload(body: unknown): UpdateMuonSachPayload {
        if (!body || typeof body !== "object") {
            throw new AppError("Dữ liệu cập nhật phiếu mượn không hợp lệ", 400);
        }
        return body as UpdateMuonSachPayload;
    }
}
