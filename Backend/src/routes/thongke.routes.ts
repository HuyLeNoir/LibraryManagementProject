import { Router } from "express";
import { authenticate, authorize } from "../middlewares/auth.middleware.js";
import { ThongKeController } from "../controllers/thongke.controller.js";

const router = Router();
// /thong-ke/
router.route("/").get(authenticate, authorize(["nhanvien"]), ThongKeController.getThongKeKPI);

// /thong-ke/doanh-thu-theo-thang
router
    .route("/doanh-thu-theo-thang")
    .get(authenticate, authorize(["nhanvien"]), ThongKeController.getThongKeDoanhThuTheoThang);

// /thong-ke/:period
router
    .route("/top-sach/:period")
    .get(authenticate, authorize(["nhanvien"]), ThongKeController.getThongKeTop5MuonTraSach);

// /thong-ke/stockpile
router
    .route("/stockpile")
    .get(authenticate, authorize(["nhanvien"]), ThongKeController.getThongKeStockpile);
export default router;
