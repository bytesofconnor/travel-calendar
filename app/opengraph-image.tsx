import { ImageResponse } from 'next/og'

import { brand } from '@/lib/brand'
import { jauntInk, jauntMarkPath, jauntMarkViewBox, jauntPaper, jauntTile } from '@/lib/jaunt-mark'

export const alt = `${brand.name} — a shared trip calendar`
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function OGImage() {
  return new ImageResponse(
    (
      <div
        style={{
          background: jauntInk,
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          fontFamily: 'Georgia, serif',
          position: 'relative',
          padding: '80px 96px',
        }}
      >
        <div
          style={{
            display: 'flex',
            width: 220,
            height: 220,
            borderRadius: 48,
            background: jauntTile,
            alignItems: 'center',
            justifyContent: 'center',
            marginRight: 56,
          }}
        >
          <svg width="150" height="146" viewBox={jauntMarkViewBox}>
            <path fill={jauntInk} d={jauntMarkPath} />
          </svg>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div
            style={{
              fontSize: 84,
              fontWeight: 400,
              color: jauntPaper,
              lineHeight: 1,
              letterSpacing: '-0.03em',
            }}
          >
            {brand.fullName}
          </div>
          <div
            style={{
              fontSize: 28,
              color: '#A8A29A',
              marginTop: 24,
              lineHeight: 1.4,
              fontFamily: 'system-ui, sans-serif',
            }}
          >
            One calendar for everyone on the trip.
          </div>
        </div>
        <div
          style={{
            position: 'absolute',
            bottom: 48,
            left: 96,
            fontSize: 20,
            color: '#C4B59C',
            letterSpacing: '0.08em',
            fontFamily: 'system-ui, sans-serif',
          }}
        >
          jauntcal.app
        </div>
      </div>
    ),
    { ...size },
  )
}
