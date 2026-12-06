import React from 'react'

export default function Message({ text, type }) {
  return <p className={'message ' + (type || '')}>{text || ''}</p>
}
