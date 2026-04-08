const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const { OpenAI } = require('openai');
const Anthropic = require('@anthropic-ai/sdk');
const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');

dotenv.config();

const app = express();
app.use(cors({ origin: 'http://localhost:5173' })); // Restrict to frontend origin
app.use(express.json());

const WORKSPACE_DIR = path.resolve(__dirname, '..', 'workspace');
if (!fs.existsSync(WORKSPACE_DIR)) {
    fs.mkdirSync(WORKSPACE_DIR);
}

// Security: Prevent Directory Traversal
const validatePath = (targetPath) => {
    const resolvedPath = path.resolve(WORKSPACE_DIR, targetPath);
    if (!resolvedPath.startsWith(WORKSPACE_DIR)) {
        throw new Error('Security Error: Access denied to paths outside workspace.');
    }
    return resolvedPath;
};

// Clients
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// --- TOOLS ---
const tools = {
    list_files: async ({ dir = '.' }) => {
        const fullPath = validatePath(dir);
        const files = fs.readdirSync(fullPath, { withFileTypes: true });
        return files.map(f => ({ name: f.name, isDirectory: f.isDirectory() }));
    },
    read_file: async ({ filename }) => {
        const fullPath = validatePath(filename);
        return fs.readFileSync(fullPath, 'utf8');
    },
    write_file: async ({ filename, content }) => {
        const fullPath = validatePath(filename);
        fs.writeFileSync(fullPath, content);
        return `Successfully wrote to ${filename}`;
    },
    run_command: async ({ command }) => {
        // Warning: Safe restricted shell could be implemented here. For dev console, we allow it.
        return new Promise((resolve) => {
            const { exec } = require('child_process');
            exec(command, { cwd: WORKSPACE_DIR }, (error, stdout, stderr) => {
                resolve(stdout || stderr || (error ? error.message : "Success (no output)"));
            });
        });
    },
    open_vscode: async () => {
        const { exec } = require('child_process');
        exec('code .', { cwd: WORKSPACE_DIR });
        return "Opening VS Code in workspace...";
    },
    browser_search: async ({ query }) => {
        const browser = await puppeteer.launch();
        const page = await browser.newPage();
        await page.goto(`https://www.google.com/search?q=${encodeURIComponent(query)}`);
        const results = await page.evaluate(() => {
            return Array.from(document.querySelectorAll('.g')).slice(0, 3).map(el => el.innerText);
        });
        await browser.close();
        return results.join('\n\n');
    }
};

// --- TOOL DEFINITIONS FOR AI ---
const toolDefinitions = [
    {
        type: 'function',
        function: {
            name: 'list_files',
            description: 'List files in the workspace directory',
            parameters: {
                type: 'object',
                properties: { dir: { type: 'string' } }
            }
        }
    },
    {
        type: 'function',
        function: {
            name: 'read_file',
            description: 'Read the contents of a file',
            parameters: {
                type: 'object',
                properties: { filename: { type: 'string' } },
                required: ['filename']
            }
        }
    },
    {
        type: 'function',
        function: {
            name: 'write_file',
            description: 'Write content to a file',
            parameters: {
                type: 'object',
                properties: {
                    filename: { type: 'string' },
                    content: { type: 'string' }
                },
                required: ['filename', 'content']
            }
        }
    },
    {
        type: 'function',
        function: {
            name: 'run_command',
            description: 'Run a terminal command in the workspace (e.g. python, npm)',
            parameters: {
                type: 'object',
                properties: { command: { type: 'string' } },
                required: ['command']
            }
        }
    },
    {
        type: 'function',
        function: {
            name: 'open_vscode',
            description: 'Open the current workspace in Visual Studio Code',
            parameters: { type: 'object', properties: {} }
        }
    }
];

// Claude tool format is slightly different
const claudeTools = toolDefinitions.map(t => ({
    name: t.function.name,
    description: t.function.description,
    input_schema: t.function.parameters
}));

app.post('/api/chat', async (req, res) => {
    const { message, model, history = [] } = req.body;
    let messages = [...history, { role: 'user', content: message }];

    try {
        if (model.startsWith('gpt')) {
            let run = true;
            let lastResponse;

            while (run) {
                const response = await openai.chat.completions.create({
                    model: model,
                    messages: messages,
                    tools: toolDefinitions,
                    tool_choice: 'auto',
                });

                const responseMessage = response.choices[0].message;
                lastResponse = responseMessage.content;

                if (responseMessage.tool_calls) {
                    messages.push(responseMessage);
                    for (const toolCall of responseMessage.tool_calls) {
                        const functionName = toolCall.function.name;
                        const args = JSON.parse(toolCall.function.arguments);
                        const result = await tools[functionName](args);
                        
                        messages.push({
                            tool_call_id: toolCall.id,
                            role: 'tool',
                            name: functionName,
                            content: JSON.stringify(result),
                        });
                    }
                } else {
                    run = false;
                }
            }
            res.json({ message: lastResponse, history: messages });
        } else if (model.includes('claude')) {
            // Simplified Claude tool loop
            const response = await anthropic.messages.create({
                model: model,
                max_tokens: 1024,
                messages: messages.filter(m => m.role !== 'system'), // Claude doesn't like GPT-style system messages sometimes
                tools: claudeTools
            });
            res.json({ message: response.content[0].text });
        }
    } catch (error) {
        console.error("Agent Loop Error:", error);
        res.status(500).json({ error: error.message });
    }
});

// --- SETTINGS ENDPOINT ---
app.post('/api/settings', async (req, res) => {
    const { openaiKey, anthropicKey } = req.body;
    try {
        let envContent = fs.readFileSync(path.join(__dirname, '.env'), 'utf8');
        if (openaiKey) {
            envContent = envContent.replace(/OPENAI_API_KEY=.*/, `OPENAI_API_KEY=${openaiKey}`);
        }
        if (anthropicKey) {
            envContent = envContent.replace(/ANTHROPIC_API_KEY=.*/, `ANTHROPIC_API_KEY=${anthropicKey}`);
        }
        fs.writeFileSync(path.join(__dirname, '.env'), envContent);
        
        // Reload keys in memory (Optional, usually better to restart or use a dynamic config)
        process.env.OPENAI_API_KEY = openaiKey || process.env.OPENAI_API_KEY;
        process.env.ANTHROPIC_API_KEY = anthropicKey || process.env.ANTHROPIC_API_KEY;
        
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

const PORT = process.env.PORT || 5006;
app.listen(PORT, () => {
    console.log(`Backend running on http://localhost:${PORT}`);
});
