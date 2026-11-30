'use client'

import { motion, useReducedMotion, type Variants } from 'motion/react'
import type { ReactNode } from 'react'
import { DURATION, EASE_OUT } from './motion-tokens'

const OFFSET_PX = 8
const STAGGER_S = 0.05

interface RevealProps {
  children: ReactNode
  className?: string
  delay?: number
  onScroll?: boolean
}

export function Reveal({ children, className, delay = 0, onScroll = false }: RevealProps) {
  const shouldReduce = useReducedMotion()
  const initial = { opacity: 0, y: shouldReduce ? 0 : OFFSET_PX }
  const target = { opacity: 1, y: 0 }
  const transition = { duration: DURATION.slow, ease: EASE_OUT, delay }

  return onScroll ? (
    <motion.div
      className={className}
      initial={initial}
      whileInView={target}
      viewport={{ once: true, margin: '-60px' }}
      transition={transition}
    >
      {children}
    </motion.div>
  ) : (
    <motion.div className={className} initial={initial} animate={target} transition={transition}>
      {children}
    </motion.div>
  )
}

const containerVariants: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: STAGGER_S } },
}

export function Stagger({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div className={className} variants={containerVariants} initial="hidden" animate="show">
      {children}
    </motion.div>
  )
}

export function StaggerItem({ children, className }: { children: ReactNode; className?: string }) {
  const shouldReduce = useReducedMotion()
  const variants: Variants = {
    hidden: { opacity: 0, y: shouldReduce ? 0 : OFFSET_PX },
    show: { opacity: 1, y: 0, transition: { duration: DURATION.slow, ease: EASE_OUT } },
  }
  return (
    <motion.div className={className} variants={variants}>
      {children}
    </motion.div>
  )
}
