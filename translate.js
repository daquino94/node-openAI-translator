import fs from 'fs/promises'
import path from 'path'
import dotenv from 'dotenv'
import { fileURLToPath } from 'url'
import OpenAI from 'openai'

dotenv.config()

const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
})

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// Root directory of dictionaries - you can customize this path
const ROOT_DIR = process.env.DICTIONARIES_PATH || path.join(__dirname, 'dictionaries', 'en')

/**
 * Translates text using ChatGPT API
 * @param {string} text - The text to translate
 * @param {string} targetLang - The target language code
 * @returns {Promise<string>} - The translated text
 */
async function translateTextWithChatGPT(text, targetLang) {
    const languageNames = {
        'es': 'Spanish',
        'fr': 'French',
        'de': 'German',
        'it': 'Italian',
        'pt': 'Portuguese',
        'hi': 'Hindi',
        'ja': 'Japanese',
        'ko': 'Korean',
        'zh': 'Chinese',
        'ar': 'Arabic',
        'ru': 'Russian',
        'nl': 'Dutch',
        'sv': 'Swedish',
        'da': 'Danish',
        'no': 'Norwegian',
        'fi': 'Finnish',
        'pl': 'Polish',
        'tr': 'Turkish'
    }

    const fullLanguageName = languageNames[targetLang] || targetLang

    const response = await openai.chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [
            {
                role: 'system',
                content: `You are a professional translator. Your task is to translate JSON content from English to ${fullLanguageName}. 

IMPORTANT RULES:
- ONLY translate the VALUES in the JSON, never the keys
- Preserve the exact JSON structure and formatting
- Maintain technical terms and code-related strings appropriately
- Keep placeholders like {{variable}} unchanged
- Return ONLY the translated JSON, no explanations or markdown formatting
- The output language must be ${fullLanguageName}, not English

Example:
Input: {"welcome": "Hello", "user": "User"}
Output: {"welcome": "Ciao", "user": "Utente"} (if Italian)`,
            },
            {
                role: 'user',
                content: `Translate this JSON to ${fullLanguageName}:\n\n${text}`,
            },
        ],
        temperature: 0.1, // Lower temperature for more consistent translations
    })

    return response.choices[0].message.content.trim()
}

/**
 * Recursively processes directories and translates JSON files
 * @param {string} dirPath - The directory path to process
 * @param {string} targetLang - The target language code
 */
async function processDirectory(dirPath, targetLang) {
    console.log(`Processing directory for language: ${targetLang}`)

    const files = await fs.readdir(dirPath)

    for (const file of files) {
        const filePath = path.join(dirPath, file)
        const stat = await fs.stat(filePath)

        if (stat.isDirectory()) {
            await processDirectory(filePath, targetLang)
        } else if (file.endsWith('.json')) {
            try {
                const fileContents = await fs.readFile(filePath, 'utf8')
                const translated = await translateTextWithChatGPT(
                    fileContents,
                    targetLang,
                )

                const newPath = filePath.replace(/\/en\//, `/${targetLang}/`)

                await fs.mkdir(path.dirname(newPath), { recursive: true })
                await fs.writeFile(newPath, translated, 'utf8')

                console.log(`✅ Translated: ${path.basename(filePath)} -> ${targetLang.toUpperCase()}`)
            } catch (err) {
                console.error(`❌ Error processing file ${filePath}:`, err)
            }
        }
    }
}

const targetLanguage = process.argv[2] || 'hi'
console.log(`Starting translation to: ${targetLanguage}`)
console.log(`Looking for dictionaries in: ${ROOT_DIR}`)

try {
    await fs.access(ROOT_DIR)
} catch (error) {
    console.error(`❌ Error: Source directory not found: ${ROOT_DIR}`)
    console.error('📁 Please ensure your English dictionaries are in the correct location.')
    console.error('💡 You can set a custom path using the DICTIONARIES_PATH environment variable.')
    console.error(`   Example: DICTIONARIES_PATH=/path/to/your/dictionaries/en npm run translate:${targetLanguage}`)
    process.exit(1)
}

try {
    await processDirectory(ROOT_DIR, targetLanguage)
    console.log('🎉 Translation completed successfully!')
} catch (error) {
    console.error('💥 Translation failed:', error)
    process.exit(1)
}