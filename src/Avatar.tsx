/** Zeigt den Avatar: eigenes Foto (Data-URL) oder Emoji. */
export default function Avatar({ value, big = false }: { value: string; big?: boolean }) {
  return (
    <div className={`avatar ${big ? 'big' : ''}`}>
      {value.startsWith('data:') ? <img src={value} alt="" /> : value}
    </div>
  )
}
