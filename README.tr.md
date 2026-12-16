# word-paste

Word ve Excel'den **biçimi kaybetmeden**, ve pano HTML'ini **sayfanıza hiç
eklemeden** yapıştırma.

`word-paste`; Word'ün, Excel'in, Outlook'un ya da bir web sayfasının panoya
koyduğu HTML'i küçük bir JSON yapısına çevirir: metin parçaları, paragraflar ve
birleşik hücreli tablolar. Editörünüz bu yapıdan kurulur, sunucunuz bu yapıyı
doğrular ve sakladığınız şey bu yapıdır. Pano HTML'inin kendisi atılır.

[English](README.md)

![Word içeriğinin yapıştırılması: solda editör, sağda saklanan JSON](docs/demo.png)

## Neden

Word'den yapıştırmayı kabul etmenin bilinen iki yolu da kötüdür:

- **HTML'i alıp temizlemek.** Başkasının yazılımının ürettiği işaretlemeyi
  saklar ve gösterirsiniz. Temizleyicideki her açık uygulamanızda bir XSS
  olur; Word'ün HTML'ini (`mso-*` stilleri, koşullu yorumlar, `<o:p>`) sonradan
  basmak ya da dönüştürmek de zordur.
- **Düz metin almak.** Güvenlidir, ama kalın başlık, girinti ve tablonun tamamı
  kaybolur; kullanıcı hepsini yeniden yazar.

`word-paste` üçüncü bir yol izler: HTML'i etkisiz bir belgede okur, yalnız
basılı bir belgenin ihtiyaç duyduğunu tutar ve size işaretleme yerine veri
verir.

Yapıştırmadan sonra kalanlar:

| Korunur | Atılır |
| --- | --- |
| kalın, italik, altı çizili | yazı tipi |
| punto, yazı rengi | resimler, gömülü nesneler |
| hizalama, sol girinti, asılı girinti | bağlantı adresleri (bağlantının metni kalır) |
| numaralı ve madde işaretli listeler (işaret metin olarak) | betikler, olay işleyicileri, `<style>`, sınıflar |
| satır sonları | gizli öğeler (`display:none`, `mso-hide`) |
| tablolar: birleşik hücreler (`colspan`/`rowspan`), sütun genişlikleri, kenar kenar kenarlıklar, hücre dolgusu, dikey hizalama | konumlandırma, `url()` içeren arka planlar |

Word ve Excel'in `<style>` içindeki sınıf kurallarıyla (`p.MsoNormal`,
`td.xl65`) verdiği biçim de okunur, yalnız satır içi stiller değil.

## Kurulum

Paket GitHub'dan kurulur:

```sh
npm install github:abdullahHanJS/word-paste
# ya da
bun add github:abdullahHanJS/word-paste
```

Üç giriş noktası vardır. Çekirdeğin bağımlılığı yoktur; diğer ikisi, yalnız
kullanırsanız kuracağınız eş bağımlılıkları (peer dependency) ister.

| İçe aktarma | Çalıştığı yer | Gerektirir |
| --- | --- | --- |
| `word-paste` | tarayıcı | hiçbir şey |
| `word-paste/server` | Node, Bun (DOM gerekmez) | `zod` ^4 |
| `word-paste/react` | tarayıcı | `react` >= 18 |

## Kullanım

### 1. Tarayıcıda: panodan yapıya

```ts
import { htmlToContent, contentToFragment } from 'word-paste'

editor.addEventListener('paste', (event) => {
  // Tarayıcının pano HTML'ini kendisinin eklemesini durdurun.
  event.preventDefault()
  const html = event.clipboardData.getData('text/html')

  const content = htmlToContent(html)

  // Yapıdan DOM kurulur (yalnız createElement ve metin düğümleri).
  editor.append(contentToFragment(content, document))
})
```

Editörün o anki durumu da aynı ayrıştırıcıyla okunur; okuduğunuz şey her zaman
geçerli yapıdır:

```ts
const content = htmlToContent(editorElement, { keepEmpty: true })
```

### 2. Sunucuda: saklamadan önce doğrulama

İstemciye güvenmeyin: rotanız herhangi bir JSON ile doğrudan çağrılabilir.

```ts
import { parseContent } from 'word-paste/server'

const parsed = parseContent(body.content, {
  messages: {
    empty: 'Metin boş bırakılamaz.',
    'hidden-text':
      'Yazı rengi arka planla neredeyse aynı; görünmeyen metin kabul edilmez.',
  },
})
if (!parsed.ok) return reply(400, { code: parsed.code, message: parsed.message })

await db.notes.insert({
  content: parsed.content, // düzeltilmiş, saklanabilir
  text: parsed.text, // düz metin: arama ve listeler için
})
```

`parseContent` katı bir Zod şemasını denetler (`html`, `href`, `font` gibi
bilinmeyen bir alan yok sayılmaz, **reddedilir**), metni düzeltir (DOCX/XML
dosyasını bozacak denetim karakterleri atılır), tablo ızgarasını onarır
(çakışan birleşimler kırpılır, kısa satırlar tamamlanır), sütun genişliklerini
sayfaya sığdırır ve düşük kontrastla gizlenmiş metni (beyaz üstüne beyaz)
reddeder.

Hata kodları: `invalid`, `too-large`, `invalid-color`, `size-too-small`,
`size-too-large`, `too-many-columns`, `hidden-text`, `empty`, `text-too-long`.
İletiler varsayılan olarak İngilizcedir; `messages` ile kendinizinkini verin.

Şema, daha büyük bir Zod şemasına gömmek isterseniz `contentSchema` (ve
`createContentSchema(limits)`) olarak dışa açıktır.

### 3. Hazır React editörü

```tsx
import { WordPasteEditor } from 'word-paste/react'
import { stripEmptyParagraphs, type PasteContent } from 'word-paste'
import 'word-paste/style.css' // isteğe bağlı

function NotFormu() {
  const [content, setContent] = useState<PasteContent>([])
  return (
    <>
      <WordPasteEditor
        initialContent={content}
        onChange={setContent}
        defaultAlign="justify"
        labels={{
          editor: 'Metin',
          toolbar: 'Metin biçimi',
          bold: 'Kalın',
          italic: 'İtalik',
          underline: 'Altı çizili',
          alignLeft: 'Sola yasla',
          alignCenter: 'Ortala',
          alignRight: 'Sağa yasla',
          alignJustify: 'İki yana yasla',
          joinLines: 'Satır sonlarını birleştir',
          joinLinesHint:
            'PDF ya da e-postadan gelen, her satırı ayrı paragraf olmuş metni toplar',
        }}
      />
      <button onClick={() => kaydet(stripEmptyParagraphs(content))}>Kaydet</button>
    </>
  )
}
```

Araç çubuğu olan bir `contentEditable` alanıdır (kalın, italik, altı çizili,
hizalama, PDF'ten kopyalanan metin için "satır sonlarını birleştir").
Yapıştırma kesilir, sürükle-bırak kapalıdır, durumu DOM'dan `htmlToContent` ile
okunur. Proplar: `initialContent`, `onChange`, `defaultAlign`, `options`,
`labels`, `toolbar`, `toolbarExtra`, `invalid`, `className`, `style`, `id`,
`aria-describedby` ve `ref` (`getContent()`, `setContent()`, `focus()`).

Editör hücre metnini düzenletir, satır ya da sütun eklemez: yapısı değişecek
tablo yeniden yapıştırılır.

## Yapı

```ts
type PasteContent = (Paragraph | Table)[]

interface Paragraph {
  type: 'paragraph'
  align?: 'left' | 'center' | 'right' | 'justify'
  indent?: number // twip (1/20 punto)
  runs: Run[]
}

interface Run {
  text: string // '\n' satır sonudur
  bold?: true
  italic?: true
  underline?: true
  size?: number // yarım punto; varsayılan puntoya eşitse yazılmaz
  color?: string // 'RRGGBB'; siyahsa yazılmaz
}

interface Table {
  type: 'table'
  columnWidths: number[] // twip, ızgara sütunu başına
  rows: Cell[][] // HTML'deki gibi: birleşik hücre yalnız başladığı satırda durur
}

interface Cell {
  paragraphs: Paragraph[]
  colSpan?: number
  rowSpan?: number
  shading?: string // 'RRGGBB'
  verticalAlign?: 'top' | 'center' | 'bottom'
  borders?: { top: boolean; right: boolean; bottom: boolean; left: boolean } // yoksa dört kenar da çizilir
}
```

Birimler Word'ün birimleridir (yarım punto ve twip); yapı
[`docx`](https://github.com/dolanmiu/docx) gibi DOCX üreticilerine bire bir,
HTML ya da PDF'e de kolayca çevrilir.

## Yardımcılar, seçenekler

Yardımcı işlevlerin listesi (`plainTextToContent`, `contentPlainText`,
`joinWrappedParagraphs`, `contentLimitIssue`, `walkGrid`, …) ve seçeneklerin
tamamı (`pageWidth`, `defaultSize`, `minContrast`, `listIndent`, `limits`)
[İngilizce README](README.md#helpers)'dedir. Aynı seçenekleri tarayıcıda ve
sunucuda aynı değerlerle kullanın.

## Güvenlik modeli

1. **Pano HTML'i sayfanıza hiç değmez.** Metin, `DOMParser` ile ayrı bir
   belgede okunur; orada betik çalışmaz, kaynak yüklenmez. İçinden yalnız metin
   ve belirli birkaç biçim değeri alınır.
2. **Editör veriden kurulur.** `contentToFragment` yalnız `createElement`,
   metin düğümleri ve doğrulanmış sayı ile hex renklerden kurulan stil
   metinleri kullanır. `<p>`, `<span>`, `<br>`, `<table>`, `<tbody>`, `<tr>`,
   `<td>` ile `style`, `colspan`, `rowspan` üretir, başka hiçbir şey üretmez.
   `<img onerror=…>` gibi bir metin, metin olarak kalır.
3. **Sunucu yeniden doğrular.** Şema katıdır, renk altı haneli hex olmalıdır,
   punto ve sayılar sınırlıdır.
4. **Gizli metin reddedilir.** Rengi arka planıyla neredeyse aynı olan metin
   (beyaz üstüne beyaz, minik punto) tarayıcıda görünür yapılır, sunucuda
   reddedilir; böylece bir belge, onaylayanın görmediği bir metin taşıyamaz.

Saklanan içeriği `innerHTML` ile göstermeyin; `contentToFragment` kullanın ya
da yapıyı kendi bileşenlerinize çevirin.

## Geliştirme

```sh
bun install
bun run test       # vitest + jsdom
bun run typecheck
bun run build      # tsc ile dist/ (commit edilir; GitHub'dan kurulum derleme istemez)
bun run demo       # http://127.0.0.1:4173/
```

## Kaynağı

Bir üniversite enstitüsünde kullanılan belge yönetim sisteminden çıkarıldı;
orada Word'den yapıştırılan kurul kararlarının yazıldığı gibi basılması
gerekiyordu.

## Lisans

[MIT](LICENSE) © Abdullah Han, Arif Can Güneş, Metehan Şenyer
