import { motion } from 'motion/react';
import { Link } from 'react-router';

export default function NotFoundPage({ message }: { message?: string }) {
  return (
    <div className="grid min-h-[60vh] place-items-center text-center">
      <div>
        <motion.div
          className="gold-text text-8xl font-bold"
          dir="ltr"
          initial={{ opacity: 0, rotateX: 80 }}
          animate={{ opacity: 1, rotateX: 0 }}
          transition={{ type: 'spring', stiffness: 120, damping: 14 }}
        >
          404
        </motion.div>
        <p className="mt-3 text-lg font-semibold">{message ? 'غير موجودة' : 'الصفحة غير موجودة'}</p>
        <p className="text-muted">{message ?? 'ربما تغيّر الرابط أو كُتب بشكل خاطئ.'}</p>
        <Link to="/" className="mt-5 inline-block font-semibold text-gold hover:underline">
          العودة إلى الرئيسية
        </Link>
      </div>
    </div>
  );
}
