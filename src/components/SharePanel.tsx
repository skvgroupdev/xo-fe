import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

export function SharePanel({ roomId }: { roomId: string }) {
  const [qr, setQr] = useState('')
  const [copied, setCopied] = useState(false)
  const link = `${window.location.origin}/room/${roomId}`

  useEffect(() => {
    let active = true
    QRCode.toDataURL(link, { width: 240, margin: 2, color: { dark: '#17151F', light: '#FFFFFF' } })
      .then((value) => { if (active) setQr(value) })
    return () => { active = false }
  }, [link])

  const copy = async () => {
    await navigator.clipboard.writeText(link)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }

  const share = async () => {
    if (navigator.share) await navigator.share({ title: 'XO ຫ້າແຖວ', text: `ມາຫຼິ້ນ XO ຫ້ອງ ${roomId}`, url: link })
    else await copy()
  }

  return (
    <section className="share-card" aria-labelledby="share-title">
      <span className="eyebrow">ຫ້ອງຂອງທ່ານ</span>
      <h2 id="share-title">ຊວນໝູ່ມາຫຼິ້ນ</h2>
      <p className="room-code">{roomId}</p>
      {qr ? <img className="qr" src={qr} alt={`QR Code ສຳລັບເຂົ້າຫ້ອງ ${roomId}`} /> : <div className="qr-placeholder" aria-label="ກຳລັງສ້າງ QR Code" />}
      <button className="button button--primary" type="button" onClick={() => void share()}>ແຊຣ໌ໃຫ້ໝູ່</button>
      <button className="button button--secondary" type="button" onClick={() => void copy()}>{copied ? 'ສຳເນົາແລ້ວ ✓' : 'ສຳເນົາລິ້ງ'}</button>
      <p className="hint" aria-live="polite">{copied ? 'ສຳເນົາລິ້ງແລ້ວ' : 'ສະແກນ QR ຫຼື ສົ່ງລິ້ງໃຫ້ໝູ່'}</p>
    </section>
  )
}
