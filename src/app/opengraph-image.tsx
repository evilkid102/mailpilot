import { ImageResponse } from 'next/og'

export const alt = 'MailPilot: email automation for busy teams'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: 72,
        background:
          'radial-gradient(55% 60% at 85% 10%, rgba(91,79,217,0.55), transparent 70%), #0c0c0e',
        color: '#fafafa',
        fontFamily: 'sans-serif',
      }}
    >
      <div
        style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 34, fontWeight: 700 }}
      >
        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: 16,
            background: '#5B4FD9',
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'flex-end',
            padding: 8,
          }}
        >
          <div
            style={{
              width: 14,
              height: 14,
              borderRadius: 7,
              background: '#FFB020',
              display: 'flex',
            }}
          />
        </div>
        MailPilot
      </div>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          fontSize: 78,
          fontWeight: 700,
          lineHeight: 1.04,
          letterSpacing: -2,
        }}
      >
        <div>Every email,</div>
        <div style={{ color: '#a9a8f7' }}>sorted before you open it.</div>
      </div>
      <div style={{ fontSize: 28, color: '#a1a1aa' }}>
        Classify · extract · route · monitor, with people in control
      </div>
    </div>,
    size,
  )
}
