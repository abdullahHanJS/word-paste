// Hand-written samples in the shape of the HTML Word puts on the clipboard
// (CF_HTML): the `MsoNormal` class, `<o:p>`, `mso-*` declarations, a list
// marker inside conditional comments, `windowtext` borders and a table that
// declares a shared border on one cell only. Not captured from a real Word
// clipboard; written after Word's known output. The text is Turkish on
// purpose: it exercises non-ASCII letters.

export const WORD_HEAD = `<html xmlns:o="urn:schemas-microsoft-com:office:office"
xmlns:w="urn:schemas-microsoft-com:office:word"
xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta http-equiv=Content-Type content="text/html; charset=utf-8">
<meta name=Generator content="Microsoft Word 15">
<link rel=File-List href="file:///C:/Users/x/AppData/Local/Temp/msohtmlclip1/01/clip_filelist.xml">
<style>
<!--
 /* Font Definitions */
 @font-face
	{font-family:"Cambria Math";
	panose-1:2 4 5 3 5 4 6 3 2 4;}
 /* Style Definitions */
 p.MsoNormal, li.MsoNormal, div.MsoNormal
	{mso-style-unhide:no;
	margin:0cm;
	font-size:12.0pt;
	font-family:"Times New Roman",serif;}
p.MsoListParagraph, li.MsoListParagraph, div.MsoListParagraph
	{margin-top:0cm;
	margin-right:0cm;
	margin-bottom:0cm;
	margin-left:36.0pt;
	font-size:12.0pt;}
span.Vurgu
	{font-weight:bold;
	color:#C00000;}
@page WordSection1
	{size:595.3pt 841.9pt;}
-->
</style>
</head>
<body lang=TR style='tab-interval:35.4pt'>
<!--StartFragment-->`

export const WORD_TAIL = `<!--EndFragment-->
</body>
</html>`

/** Two formatted paragraphs, an empty one and a two-item numbered list. */
export const WORD_PARAGRAPHS = `${WORD_HEAD}
<p class=MsoNormal style='text-align:justify'><span style='font-size:11.0pt'>Enstitümüz
<b>Yazılım Mühendisliği</b> Anabilim Dalı öğrencisi <u>Abdullah Han</u>&#8217;ın
talebinin <i>uygun olduğuna</i> oy birliği ile karar verildi.<o:p></o:p></span></p>

<p class=MsoNormal><span style='font-size:11.0pt'><o:p>&nbsp;</o:p></span></p>

<p class=MsoNormal align=center style='text-align:center'><b><span
style='font-size:14.0pt;color:red'>EK LİSTE</span></b><span class=Vurgu> önemli</span></p>

<p class=MsoListParagraph style='margin-left:36.0pt;text-indent:-18.0pt;
mso-list:l0 level1 lfo1'><![if !supportLists]><span style='font-size:11.0pt;
mso-fareast-font-family:"Times New Roman"'><span style='mso-list:Ignore'>1.<span
style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
</span></span></span><![endif]><span style='font-size:11.0pt'>Birinci madde<o:p></o:p></span></p>

<p class=MsoListParagraph style='margin-left:36.0pt;text-indent:-18.0pt;
mso-list:l0 level1 lfo1'><![if !supportLists]><span style='font-size:11.0pt'><span
style='mso-list:Ignore'>2.<span style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp;&nbsp;&nbsp;
</span></span></span><![endif]><span style='font-size:11.0pt'>İkinci<br>
madde<span style='display:none;mso-hide:all'>gizli</span><o:p></o:p></span></p>
${WORD_TAIL}`

/**
 * A 3-column table: a grey heading over two columns and a cell over two rows
 * in the first row; shared borders are on one cell only, as Word writes them.
 */
export const WORD_TABLE = `${WORD_HEAD}
<p class=MsoNormal><span style='font-size:11.0pt'>Aşağıdaki liste kabul edildi.<o:p></o:p></span></p>

<table class=MsoTableGrid border=1 cellspacing=0 cellpadding=0
 style='border-collapse:collapse;border:none;mso-border-alt:solid windowtext .5pt;
 mso-yfti-tbllook:1184;mso-padding-alt:0cm 5.4pt 0cm 5.4pt'>
 <tr style='mso-yfti-irow:0;mso-yfti-firstrow:yes'>
  <td width=302 colspan=2 valign=top style='width:226.5pt;border:solid windowtext 1.0pt;
  mso-border-alt:solid windowtext .5pt;background:#D9D9D9;mso-background-themecolor:
  background1;mso-background-themeshade:217;padding:0cm 5.4pt 0cm 5.4pt'>
  <p class=MsoNormal align=center style='text-align:center'><b><span
  style='font-size:11.0pt'>Öğrenci<o:p></o:p></span></b></p>
  </td>
  <td width=151 rowspan=2 style='width:113.25pt;border:solid windowtext 1.0pt;
  border-left:none;mso-border-left-alt:solid windowtext .5pt;mso-border-alt:
  solid windowtext .5pt;padding:0cm 5.4pt 0cm 5.4pt'>
  <p class=MsoNormal><span style='font-size:11.0pt'>Sonuç<o:p></o:p></span></p>
  </td>
 </tr>
 <tr style='mso-yfti-irow:1;mso-yfti-lastrow:yes'>
  <td width=151 valign=top style='width:113.25pt;border:solid windowtext 1.0pt;
  border-top:none;mso-border-top-alt:solid windowtext .5pt;mso-border-alt:solid windowtext .5pt;
  padding:0cm 5.4pt 0cm 5.4pt'>
  <p class=MsoNormal><span style='font-size:11.0pt'>Abdullah Han<o:p></o:p></span></p>
  </td>
  <td width=151 valign=top style='width:113.25pt;border-top:none;border-left:
  none;border-bottom:solid windowtext 1.0pt;border-right:solid windowtext 1.0pt;
  mso-border-top-alt:solid windowtext .5pt;mso-border-left-alt:solid windowtext .5pt;
  mso-border-alt:solid windowtext .5pt;background:black;padding:0cm 5.4pt 0cm 5.4pt'>
  <p class=MsoNormal><span style='font-size:11.0pt;color:white'>Yazılım</span></p>
  <p class=MsoNormal><span style='font-size:11.0pt;color:white'>Mühendisliği<o:p></o:p></span></p>
  </td>
 </tr>
</table>

<p class=MsoNormal><span style='font-size:11.0pt'><o:p>&nbsp;</o:p></span></p>
${WORD_TAIL}`

/** Security: everything that must not reach the page. */
export const HOSTILE_HTML = `<div onclick="alert(1)">
<script>window.__pwned = true</script>
<img src="http://example.com/izle.png" onerror="window.__pwned = true">
<a href="javascript:alert(1)">bağlantı metni</a>
<iframe src="http://example.com"></iframe>
<p style="color:#ffffff">beyaz yazı</p>
<p style="font-size:1pt">minik yazı</p>
<p style="position:fixed;top:0;font-family:Wingdings;background:url(http://example.com/x.png)">konumlu</p>
<span style="display:none">görünmez</span>
<table><tr><td style="background:#000">siyah zeminde siyah</td></tr></table>
</div>`
