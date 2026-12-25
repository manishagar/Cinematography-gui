import axios from "axios";
import { CLEAN_BASE_URL } from "../utils/axiosConfig";

// Use the same proxy origin as the existing password login.
// Keep public OTP requests separate from authenticated interceptors.
const otpApi = axios.create({ baseURL: CLEAN_BASE_URL, timeout: 20000, withCredentials: true });
const prefix = "/admin/users/admin/otp";
export const sendOtp = (identifier) => otpApi.post(`${prefix}/send`, { identifier, otpChannel: "EMAIL" });
export const verifyOtp = (challengeId, otp, captchaToken, replaceOldest = false) => otpApi.post(`${prefix}/verify`, { challengeId, otp, captchaToken: captchaToken || null }, {params: replaceOldest ? {replaceOldest:true} : {}});
export const resendOtp = (challengeId) => otpApi.post(`${prefix}/resend`, { challengeId });
