import { prisma } from "../config/prisma";
import { logger } from "../config/logger";

const HOUR = 60 * 60 * 1000;

const cleanOtps = async () => {
  try {
    const { count } = await prisma.otpCode.deleteMany({
      where: { expiresAt: { lt: new Date(Date.now() - HOUR) } },
    });
    if (count) logger.info({ count }, "Deleted expired OTP codes");
  } catch (err) {
    logger.error({ err }, "OTP cleanup failed");
  }
};

export const startCleanupJobs = () => {
  void cleanOtps();
  const timer = setInterval(cleanOtps, HOUR);
  return () => clearInterval(timer); 
};