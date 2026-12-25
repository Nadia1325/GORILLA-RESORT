import { Router } from "express";
import { requireManager } from "../middleware/requireManager.js";
import { loginLimiter, resetRequestLimiter, authLimiter } from "../middleware/rateLimit.js";
import {
  postLogin,
  postLogout,
  getMe,
  getDashboard,
  deleteBookingHandler,
  deleteMessageHandler,
  deleteSubscriberHandler,
  postForgotPassword,
  postResetPassword,
  getResetPasswordCheck,
} from "../controllers/admin.controller.js";

const router = Router();

router.post("/login", loginLimiter, postLogin);
router.post("/logout", postLogout);
router.get("/me", requireManager, getMe);
router.get("/dashboard", requireManager, getDashboard);
router.delete("/bookings/:id", requireManager, deleteBookingHandler);
router.delete("/messages/:id", requireManager, deleteMessageHandler);
router.delete("/subscribers/:id", requireManager, deleteSubscriberHandler);
router.post("/forgot-password", resetRequestLimiter, postForgotPassword);
router.get("/reset-password/check", authLimiter, getResetPasswordCheck);
router.post("/reset-password", authLimiter, postResetPassword);

export default router;
