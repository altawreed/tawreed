import React, { useEffect, useState } from 'react'

// زرار حذف بخطوتين: أول ضغطة بتسلّح، وتاني ضغطة بتحذف.
// بيرجع لوحده بعد ٤ ثواني عشان ما يفضلش مسلّح بالغلط.
export default function DeleteButton({ onDelete, disabled }) {
  const [armed, setArmed] = useState(false)

  useEffect(() => {
    if (!armed) return
    const t = setTimeout(() => setArmed(false), 4000)
    return () => clearTimeout(t)
  }, [armed])

  return (
    <button
      type="button"
      className={'btn-del' + (armed ? ' armed' : '')}
      disabled={disabled}
      onClick={() => {
        if (!armed) {
          setArmed(true)
          return
        }
        setArmed(false)
        onDelete()
      }}
    >
      {armed ? 'تأكيد الحذف؟' : 'حذف'}
    </button>
  )
}
