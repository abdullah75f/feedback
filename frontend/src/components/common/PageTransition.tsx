import { motion } from 'framer-motion';
import React from 'react';

const pageTransition = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -20 },
  transition: { duration: 0.3 }
};

const PageTransition: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <motion.div {...pageTransition}>
    {children}
  </motion.div>
);

export default PageTransition; 