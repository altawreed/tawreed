import React from 'react'

// زرار تعديل: بيفتح السجل في الفورم اللي فوق بنفس القيم.
export default function EditButton({ onEdit }) {
  return (
    <button type="button" className="btn-edit" onClick={onEdit}>
      تعديل
    </button>
  )
}
