/*
* example usage: (run in power shell)
* node src/index.js D:\XPlatUItest\PlayWright\screenshot.png
* then navigate to http://localhost:3000/ for sampling 
* 
* 功能：点击截图 → 自动转换为Canvas坐标 → 存入JSON
*       导出的JSON可直接用于测试脚本
*/

const express = require('express');
const path = require('path');
const sharp = require('sharp');

const app = express();
const port = 3000;
let imagePath = process.argv[2];
let imageData = null;
let pickedColors = [];

// 截图缩放比例：截图尺寸 = Canvas原始尺寸 × 0.8
// 所以 截图坐标 × 1.25 = Canvas坐标
const SCALE = 1.25;

console.log(`📐 选点工具: 截图坐标 × ${SCALE} = Canvas坐标`);

if (!imagePath) {
    console.log('使用方法: node src/index.js <图片路径>');
    process.exit(1);
}

imagePath = path.resolve(imagePath);

async function loadImage() {
    console.log(`加载图片: ${imagePath}`);
    const metadata = await sharp(imagePath).metadata();
    const imageBuffer = await sharp(imagePath).raw().toBuffer({ resolveWithObject: true });
    
    imageData = {
        width: metadata.width || 0,
        height: metadata.height || 0,
        data: imageBuffer.data
    };
    
    console.log(`✅ 图片加载成功: ${imageData.width}x${imageData.height}`);
    console.log(`📍 点击截图坐标 → 自动转换为Canvas坐标 (×${SCALE})`);
}

// 用截图坐标取色（注意：取色用的是截图坐标，不是Canvas坐标）
function getPixelColorByScreenCoords(px, py) {
    if (!imageData) return null;
    const { width, height, data } = imageData;
    const ix = Math.round(px);
    const iy = Math.round(py);
    if (ix < 0 || ix >= width || iy < 0 || iy >= height) return null;
    const index = (iy * width + ix) * 3;
    return { r: data[index], g: data[index + 1], b: data[index + 2] };
}

function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(c => c.toString(16).padStart(2, '0')).join('');
}

app.get('/', (req, res) => {
    res.send(`
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>图片颜色选择器 - Canvas坐标版</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
            background: #1a1a2e;
            color: #eee;
            font-family: monospace;
            display: flex;
            flex-direction: column;
            align-items: center;
            padding: 20px;
        }
        .header {
            background: #16213e;
            padding: 12px 24px;
            border-radius: 8px;
            margin-bottom: 20px;
            border: 1px solid #2d4059;
            font-size: 14px;
        }
        .header strong { color: #5bc0de; }
        .header .hint { color: #f0ad4e; font-size: 12px; }
        .container {
            display: flex;
            gap: 20px;
            flex-wrap: wrap;
            justify-content: center;
            max-width: 1200px;
            width: 100%;
        }
        .image-wrap {
            background: #16213e;
            padding: 20px;
            border-radius: 12px;
            border: 1px solid #2d4059;
        }
        .image-wrap img {
            display: block;
            max-width: 800px;
            max-height: 600px;
            cursor: crosshair;
        }
        .panel {
            background: #16213e;
            padding: 20px;
            border-radius: 12px;
            border: 1px solid #2d4059;
            min-width: 280px;
            max-width: 400px;
            max-height: 650px;
            display: flex;
            flex-direction: column;
        }
        .panel h3 {
            color: #e94560;
            border-bottom: 1px solid #333;
            padding-bottom: 10px;
            margin-bottom: 10px;
        }
        .coords-box {
            background: #0d1b2a;
            padding: 10px;
            border-radius: 6px;
            text-align: center;
            margin-bottom: 10px;
            border: 1px solid #333;
            font-size: 14px;
            line-height: 1.8;
        }
        .coords-box .screen { color: #aaa; }
        .coords-box .canvas { color: #5bc0de; font-weight: bold; }
        .coords-box .label { color: #888; font-size: 12px; }
        .list {
            flex: 1;
            overflow-y: auto;
            max-height: 350px;
        }
        .list .empty {
            color: #555;
            text-align: center;
            padding: 40px 0;
        }
        .item {
            background: #1a1a3e;
            padding: 6px 12px;
            border-radius: 4px;
            margin-bottom: 4px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            font-size: 13px;
        }
        .item .idx { color: #666; }
        .item .xy { color: #5bc0de; }
        .item .hex { color: #fff; }
        .item .box {
            width: 24px;
            height: 24px;
            border-radius: 4px;
            border: 1px solid #444;
            display: inline-block;
        }
        .stats {
            color: #888;
            font-size: 13px;
            margin: 8px 0;
        }
        .stats strong { color: #5bc0de; }
        .btns {
            display: flex;
            gap: 8px;
            flex-wrap: wrap;
            margin-top: 10px;
        }
        .btns button {
            padding: 6px 14px;
            border: none;
            border-radius: 4px;
            cursor: pointer;
            font-size: 12px;
            font-family: monospace;
        }
        .btn-export { background: #2ecc71; color: #1a1a2e; }
        .btn-export:hover { background: #27ae60; }
        .btn-clear { background: #e94560; color: #fff; }
        .btn-clear:hover { background: #c73652; }
        .btn-copy { background: #5bc0de; color: #1a1a2e; }
        .btn-copy:hover { background: #46b8da; }
        .btn-config { background: #2d4059; color: #fff; }
        .btn-config:hover { background: #3d5069; }
        .config-box {
            background: #0d1b2a;
            padding: 10px;
            border-radius: 4px;
            margin-top: 10px;
            font-size: 11px;
            color: #aaa;
            max-height: 120px;
            overflow-y: auto;
            display: none;
            white-space: pre-wrap;
            word-break: break-all;
            border: 1px solid #2d4059;
        }
        .footer {
            color: #555;
            font-size: 12px;
            margin-top: 20px;
        }
        .warning {
            color: #f0ad4e;
            font-size: 12px;
            margin-top: 5px;
        }
    </style>
</head>
<body>
    <div class="header">
        📐 截图坐标 × <strong>${SCALE}</strong> = Canvas坐标 &nbsp;|&nbsp;
        <span class="hint">💡 导出的JSON直接用于测试脚本</span>
    </div>
    <div class="container">
        <div class="image-wrap">
            <img id="img" src="/image" alt="点击选点" />
            <div class="coords-box" id="coords">
                <span class="label">🖱️ 悬停查看坐标</span><br>
                <span class="screen">截图坐标: (0, 0)</span>
                <span style="color:#555;margin:0 8px;">→ ×${SCALE}</span>
                <span class="canvas">Canvas坐标: (0, 0)</span>
            </div>
            <div class="warning">✅ 点击图片任意位置，自动转换为Canvas坐标</div>
        </div>
        <div class="panel">
            <h3>📋 记录</h3>
            <div class="stats">已选 <strong id="count">0</strong> 个点</div>
            <div class="list" id="list"><div class="empty">点击图片添加</div></div>
            <div class="btns">
                <button class="btn-export" onclick="doExport()">📥 导出</button>
                <button class="btn-copy" onclick="doCopy()">📋 复制</button>
                <button class="btn-config" onclick="toggleConfig()">📝 配置</button>
                <button class="btn-clear" onclick="doClear()">🗑️ 清除</button>
            </div>
            <div class="config-box" id="config"></div>
        </div>
    </div>
    <div class="footer">按 Ctrl+C 停止服务器</div>

    <script>
        const SCALE = ${SCALE};
        const img = document.getElementById('img');
        const coordsBox = document.getElementById('coords');
        const listEl = document.getElementById('list');
        const countEl = document.getElementById('count');
        const configEl = document.getElementById('config');
        let records = [];
        let naturalW = 0, naturalH = 0;

        img.onload = function() {
            naturalW = this.naturalWidth;
            naturalH = this.naturalHeight;
            console.log('图片自然尺寸:', naturalW, naturalH);
        };

        function getCoords(e) {
            const rect = img.getBoundingClientRect();
            // 计算相对于图片显示区域的百分比
            let ratioX = (e.clientX - rect.left) / rect.width;
            let ratioY = (e.clientY - rect.top) / rect.height;
            
            // 限制在 0-1 范围内
            ratioX = Math.max(0, Math.min(1, ratioX));
            ratioY = Math.max(0, Math.min(1, ratioY));
            
            // 映射到图片自然尺寸（截图坐标）
            const px = Math.round(ratioX * naturalW);
            const py = Math.round(ratioY * naturalH);
            
            // 确保在有效范围内
            const safePx = Math.max(0, Math.min(naturalW - 1, px));
            const safePy = Math.max(0, Math.min(naturalH - 1, py));
            
            // 转换为Canvas坐标
            const canvasX = Math.round(safePx * SCALE);
            const canvasY = Math.round(safePy * SCALE);
            
            return { 
                px: safePx,      // 截图坐标（用于取色）
                py: safePy,
                cx: canvasX,     // Canvas坐标（用于输出）
                cy: canvasY
            };
        }

        img.addEventListener('mousemove', function(e) {
            const { px, py, cx, cy } = getCoords(e);
            coordsBox.innerHTML = \`
                <span class="label">🖱️ 悬停坐标</span><br>
                <span class="screen">截图坐标: (\${px}, \${py})</span>
                <span style="color:#555;margin:0 8px;">→ ×\${SCALE}</span>
                <span class="canvas">Canvas坐标: (\${cx}, \${cy})</span>
            \`;
        });

        img.addEventListener('click', async function(e) {
            const { px, py, cx, cy } = getCoords(e);
            
            try {
                // 发送截图坐标用于取色，但存储Canvas坐标
                const resp = await fetch('/pick', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ 
                        screenX: px,    // 截图坐标（取色用）
                        screenY: py,
                        canvasX: cx,    // Canvas坐标（存储用）
                        canvasY: cy
                    })
                });
                const data = await resp.json();
                if (data.success) {
                    records.push(data.info);
                    render();
                    coordsBox.style.borderColor = '#5bc0de';
                    setTimeout(() => coordsBox.style.borderColor = '#333', 300);
                } else {
                    console.error('服务端错误:', data.error);
                }
            } catch (err) {
                console.error('请求失败:', err);
            }
        });

        function render() {
            countEl.textContent = records.length;
            if (records.length === 0) {
                listEl.innerHTML = '<div class="empty">点击图片添加</div>';
                configEl.textContent = '';
                configEl.style.display = 'none';
                return;
            }
            listEl.innerHTML = records.map((r, i) => \`
                <div class="item">
                    <span class="idx">#\${i+1}</span>
                    <span class="xy">(\${r.x}, \${r.y})</span>
                    <span class="hex">\${r.expected.hex}</span>
                    <span class="box" style="background:\${r.expected.hex}"></span>
                </div>
            \`).join('');
            
            // 更新配置（输出Canvas坐标）
            const cfg = records.map(r => ({
                x: r.x,
                y: r.y,
                name: r.name || 'point',
                expected: r.expected
            }));
            configEl.textContent = JSON.stringify(cfg, null, 2);
        }

        function toggleConfig() {
            if (configEl.style.display === 'block') {
                configEl.style.display = 'none';
            } else {
                configEl.style.display = 'block';
            }
        }

        function doExport() {
            if (records.length === 0) { alert('没有记录'); return; }
            window.open('/export', '_blank');
        }

        function doCopy() {
            if (records.length === 0) { alert('没有记录'); return; }
            const text = JSON.stringify(records, null, 2);
            navigator.clipboard.writeText(text).then(() => alert('✅ 已复制')).catch(() => {
                const ta = document.createElement('textarea');
                ta.value = text;
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                document.body.removeChild(ta);
                alert('✅ 已复制');
            });
        }

        async function doClear() {
            if (records.length === 0) return;
            if (!confirm('确定清除？')) return;
            await fetch('/clear', { method: 'POST' });
            records = [];
            render();
            configEl.style.display = 'none';
        }

        window.doExport = doExport;
        window.doCopy = doCopy;
        window.doClear = doClear;
        window.toggleConfig = toggleConfig;

        // 启动时加载已有数据
        async function loadData() {
            try {
                const resp = await fetch('/records');
                const data = await resp.json();
                if (data.length > 0) {
                    records = data;
                    render();
                }
            } catch (e) {}
        }
        loadData();
    </script>
</body>
</html>
    `);
});

app.get('/image', (req, res) => {
    res.sendFile(imagePath);
});

app.post('/pick', express.json(), (req, res) => {
    const { screenX, screenY, canvasX, canvasY } = req.body;
    
    if (screenX === undefined || screenY === undefined || isNaN(screenX) || isNaN(screenY)) {
        return res.status(400).json({ success: false, error: '坐标参数无效' });
    }
    
    // 用截图坐标取色
    const color = getPixelColorByScreenCoords(screenX, screenY);
    if (!color) {
        return res.status(400).json({ success: false, error: `截图坐标(${screenX},${screenY})超出图片范围` });
    }
    
    const hex = rgbToHex(color.r, color.g, color.b);
    // 存储Canvas坐标
    const info = {
        x: canvasX,
        y: canvasY,
        name: 'point',
        expected: { r: color.r, g: color.g, b: color.b, hex: hex }
    };
    pickedColors.push(info);
    console.log(`📸 截图(${screenX},${screenY}) → Canvas(${canvasX},${canvasY}) ${hex}`);
    res.json({ success: true, info });
});

app.get('/records', (req, res) => {
    res.json(pickedColors);
});

app.get('/export', (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', 'attachment; filename=picked_colors.json');
    res.json(pickedColors);
});

app.post('/clear', (req, res) => {
    pickedColors = [];
    res.json({ success: true });
});

loadImage().then(() => {
    app.listen(port, () => {
        console.log(`\n🚀 服务启动: http://localhost:${port}`);
        console.log(`   📐 截图坐标 × ${SCALE} = Canvas坐标`);
        console.log(`   💡 导出的JSON直接存储Canvas坐标，用于测试脚本`);
        console.log('   ✅ 点击图片任意位置，无区域限制\n');
    });
}).catch(err => {
    console.error('加载失败:', err);
});