export interface Language {
  code: string
  name: string
  native: string
  script: string
  flores: string | null
  whisper: string | null
  opus: string | null
  rtl: boolean
}

// code, name, native, script, flores, whisper, opus
type Row = [string, string, string, string, string | null, string | null, string | null]

const rows: Row[] = [
  ['en', 'English', 'English', 'Latn', 'eng_Latn', 'en', 'en'],
  ['zh', 'Chinese', '中文', 'Hans', 'zho_Hans', 'zh', 'zh'],
  ['es', 'Spanish', 'Español', 'Latn', 'spa_Latn', 'es', 'es'],
  ['ar', 'Arabic', 'العربية', 'Arab', 'arb_Arab', 'ar', 'ar'],
  ['fr', 'French', 'Français', 'Latn', 'fra_Latn', 'fr', 'fr'],
  ['pt', 'Portuguese', 'Português', 'Latn', 'por_Latn', 'pt', null],
  ['ru', 'Russian', 'Русский', 'Cyrl', 'rus_Cyrl', 'ru', 'ru'],
  ['de', 'German', 'Deutsch', 'Latn', 'deu_Latn', 'de', 'de'],
  ['ja', 'Japanese', '日本語', 'Jpan', 'jpn_Jpan', 'ja', 'ja'],
  ['ko', 'Korean', '한국어', 'Hang', 'kor_Hang', 'ko', 'ko'],
  ['it', 'Italian', 'Italiano', 'Latn', 'ita_Latn', 'it', 'it'],
  ['tr', 'Turkish', 'Türkçe', 'Latn', 'tur_Latn', 'tr', 'tr'],
  ['vi', 'Vietnamese', 'Tiếng Việt', 'Latn', 'vie_Latn', 'vi', 'vi'],
  ['id', 'Indonesian', 'Bahasa Indonesia', 'Latn', 'ind_Latn', 'id', 'id'],
  ['pl', 'Polish', 'Polski', 'Latn', 'pol_Latn', 'pl', 'pl'],
  ['nl', 'Dutch', 'Nederlands', 'Latn', 'nld_Latn', 'nl', 'nl'],
  ['uk', 'Ukrainian', 'Українська', 'Cyrl', 'ukr_Cyrl', 'uk', 'uk'],
  ['th', 'Thai', 'ไทย', 'Thai', 'tha_Thai', 'th', 'th'],
  ['sv', 'Swedish', 'Svenska', 'Latn', 'swe_Latn', 'sv', 'sv'],
  ['cs', 'Czech', 'Čeština', 'Latn', 'ces_Latn', 'cs', 'cs'],
  ['ro', 'Romanian', 'Română', 'Latn', 'ron_Latn', 'ro', 'ro'],
  ['el', 'Greek', 'Ελληνικά', 'Grek', 'ell_Grek', 'el', null],
  ['hu', 'Hungarian', 'Magyar', 'Latn', 'hun_Latn', 'hu', 'hu'],
  ['he', 'Hebrew', 'עברית', 'Hebr', 'heb_Hebr', 'he', null],
  ['fa', 'Persian', 'فارسی', 'Arab', 'pes_Arab', 'fa', null],
  ['fi', 'Finnish', 'Suomi', 'Latn', 'fin_Latn', 'fi', 'fi'],
  ['da', 'Danish', 'Dansk', 'Latn', 'dan_Latn', 'da', 'da'],
  ['no', 'Norwegian', 'Norsk', 'Latn', 'nob_Latn', 'no', null],
  ['sk', 'Slovak', 'Slovenčina', 'Latn', 'slk_Latn', 'sk', null],
  ['bg', 'Bulgarian', 'Български', 'Cyrl', 'bul_Cyrl', 'bg', null],
  ['hr', 'Croatian', 'Hrvatski', 'Latn', 'hrv_Latn', 'hr', null],
  ['sr', 'Serbian', 'Српски', 'Cyrl', 'srp_Cyrl', 'sr', null],
  ['ca', 'Catalan', 'Català', 'Latn', 'cat_Latn', 'ca', null],
  ['ms', 'Malay', 'Bahasa Melayu', 'Latn', 'zsm_Latn', 'ms', null],
  ['fil', 'Filipino', 'Filipino', 'Latn', 'tgl_Latn', 'tl', null],
  ['sw', 'Swahili', 'Kiswahili', 'Latn', 'swh_Latn', 'sw', null],
  ['af', 'Afrikaans', 'Afrikaans', 'Latn', 'afr_Latn', 'af', 'af'],
  ['lt', 'Lithuanian', 'Lietuvių', 'Latn', 'lit_Latn', 'lt', null],
  ['lv', 'Latvian', 'Latviešu', 'Latn', 'lvs_Latn', 'lv', null],
  ['et', 'Estonian', 'Eesti', 'Latn', 'est_Latn', 'et', 'et'],
  ['sl', 'Slovenian', 'Slovenščina', 'Latn', 'slv_Latn', 'sl', null],
  ['xh', 'Xhosa', 'isiXhosa', 'Latn', 'xho_Latn', null, 'xh'],
  ['hi', 'Hindi', 'हिन्दी', 'Deva', 'hin_Deva', 'hi', 'hi'],
  ['bn', 'Bengali', 'বাংলা', 'Beng', 'ben_Beng', 'bn', null],
  ['ta', 'Tamil', 'தமிழ்', 'Taml', 'tam_Taml', 'ta', null],
  ['te', 'Telugu', 'తెలుగు', 'Telu', 'tel_Telu', 'te', null],
  ['mr', 'Marathi', 'मराठी', 'Deva', 'mar_Deva', 'mr', null],
  ['gu', 'Gujarati', 'ગુજરાતી', 'Gujr', 'guj_Gujr', 'gu', null],
  ['kn', 'Kannada', 'ಕನ್ನಡ', 'Knda', 'kan_Knda', 'kn', null],
  ['ml', 'Malayalam', 'മലയാളം', 'Mlym', 'mal_Mlym', 'ml', null],
  ['pa', 'Punjabi', 'ਪੰਜਾਬੀ', 'Guru', 'pan_Guru', 'pa', null],
  ['or', 'Odia', 'ଓଡ଼ିଆ', 'Orya', 'ory_Orya', null, null],
  ['as', 'Assamese', 'অসমীয়া', 'Beng', 'asm_Beng', 'as', null],
  ['ur', 'Urdu', 'اردو', 'Arab', 'urd_Arab', 'ur', null],
  ['ne', 'Nepali', 'नेपाली', 'Deva', 'npi_Deva', 'ne', null],
  ['sa', 'Sanskrit', 'संस्कृतम्', 'Deva', 'san_Deva', 'sa', null],
  ['sd', 'Sindhi', 'سنڌي', 'Arab', 'snd_Arab', 'sd', null],
  ['mai', 'Maithili', 'मैथिली', 'Deva', 'mai_Deva', null, null],
  ['ks', 'Kashmiri', 'کٲشُر', 'Arab', 'kas_Arab', null, null],
  ['sat', 'Santali', 'ᱥᱟᱱᱛᱟᱲᱤ', 'Olck', 'sat_Olck', null, null],
  ['kok', 'Konkani', 'कोंकणी', 'Deva', null, null, null],
  ['doi', 'Dogri', 'डोगरी', 'Deva', null, null, null],
  ['brx', 'Bodo', 'बड़ो', 'Deva', null, null, null],
  ['mni', 'Manipuri', 'মৈতৈলোন্', 'Beng', null, null, null],
]

const RTL_SCRIPTS = new Set(['Arab', 'Hebr'])

export const LANGUAGES: readonly Language[] = rows.map(
  ([code, name, native, script, flores, whisper, opus]) => ({
    code,
    name,
    native,
    script,
    flores,
    whisper,
    opus,
    rtl: RTL_SCRIPTS.has(script),
  }),
)

const byCode = new Map(LANGUAGES.map((l) => [l.code, l]))

export const getLanguage = (code: string): Language | undefined => byCode.get(code)

export type LanguageEngine = 'whisper' | 'opus' | 'nllb'

export const languagesFor = (engine: LanguageEngine): Language[] =>
  LANGUAGES.filter((l) => (engine === 'whisper' ? l.whisper : engine === 'opus' ? l.opus : l.flores))
