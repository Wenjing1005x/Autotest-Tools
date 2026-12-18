/*
*before running this script, please ensure the following dependencies are installed to project folder:

*npm install express sharp open
*npm install --save-dev @types/node @types/express
*npm install --save-dev ts-node @types/node @types/express typescript
*npm install --save-dev tsx
*/


import express from 'express';
import path from 'path';
import sharp from 'sharp';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

interface ColorInfo {
    x: number;
    y: number;
    hex: string;
    rgb: { r: number; g: number; b: number };
    filename: string;
}

class ImageColorPicker {
    private app: express.Express;
    private currentImagePath: string = '';
    private imageData: { width: number; height: number; data: Buffer } | null = null;
    private pickedColors: ColorInfo[] = [];

    constructor() {
        this.app = express();
        this.setupRoutes();
    }

    /**
     * 加载图片
     */
    async loadImage(imagePath: string): Promise<void> {
        this.currentImagePath = imagePath;
        
        // 使用 sharp 读取图片信息
        const metadata = await sharp(imagePath).metadata();
        const imageBuffer = await sharp(imagePath)
            .raw()
            .toBuffer({ resolveWithObject: true });
        
        this.imageData = {
            width: metadata.width || 0,
            height: metadata.height || 0,
            data: imageBuffer.data
        };
        
        console.log(`✅ 图片已加载: ${imagePath}`);
        console.log(`   尺寸: ${this.imageData.width}x${this.imageData.height}`);
    }

    /**
     * 获取指定像素的颜色
     */
    getPixelColor(x: number, y: number): { r: number; g: number; b: number } | null {
        if (!this.imageData) return null;
        
        const { width, height, data } = this.imageData;
        
        if (x < 0 || x >= width || y < 0 || y >= height) {
            return null;
        }
        
        const index = (y * width + x) * 3;
        return {
            r: data[index],
            g: data[index + 1],
            b: data[index + 2]
        };
    }

    /**
     * RGB 转 HEX
     */
    rgbToHex(r: number, g: number, b: number): string {
        return '#' + [r, g, b].map(c => c.toString(16).padStart(2, '0')).join('');
    }

    /**
     * 记录点击位置
     */
    recordPick(x: number, y: number): ColorInfo | null {
        const color = this.getPixelColor(x, y);
        if (!color) return null;
        
        const hex = this.rgbToHex(color.r, color.g, color.b);
        const info: ColorInfo = {
            x,
            y,
            hex,
            rgb: color,
            filename: this.currentImagePath
        };
        
        this.pickedColors.push(info);
        console.log(`📸 记录点 (${x}, ${y}) -> RGB(${color.r},${color.g},${color.b}) ${hex}`);
        
        return info;
    }

    /**
     * 获取所有记录的坐标
     */
    getPickedColors(): ColorInfo[] {
        return this.pickedColors;
    }

    /**
     * 导出为 JSON
     */
    exportJSON(): string {
        return JSON.stringify(this.pickedColors, null, 2);
    }

    /**
     * 启动 Web 服务器
     */
    async startServer(port: number = 3000): Promise<void> {
        return new Promise((resolve, reject) => {
            this.app.listen(port, () => {
                console.log(`\n🚀 服务器已启动: http://localhost:${port}`);
                console.log('   点击图片上的任意位置记录坐标和颜色');
                console.log('   按 Ctrl+C 停止服务器\n');
                resolve();
            });
        });
    }

    /**
     * 设置路由
     */
    private setupRoutes(): void {
        // 提供 HTML 页面
        this.app.get('/', (req, res) => {
            res.send(this.getHTMLPage());
        });

        // 提供图片
        this.app.get('/image', async (req, res) => {
            if (!this.currentImagePath) {
                return res.status(404).send('No image loaded');
            }
            res.sendFile(path.resolve(this.currentImagePath));
        });

        // 记录坐标
        this.app.post('/pick', express.json(), (req, res) => {
            const { x, y } = req.body;
            const info = this.recordPick(x, y);
            if (info) {
                res.json({ success: true, info });
            } else {
                res.status(400).json({ success: false, error: 'Invalid coordinates' });
            }
        });

        // 获取所有记录
        this.app.get('/records', (req, res) => {
            res.json(this.pickedColors);
        });

        // 导出 JSON
        this.app.get('/export', (req, res) => {
            res.setHeader('Content-Type', 'application/json');
            res.setHeader('Content-Disposition', 'attachment; filename=picked_colors.json');
            res.send(this.exportJSON());
        });

        // 清除记录
        this.app.post('/clear', (req, res) => {
            this.pickedColors = [];
            res.json({ success: true });
        });
    }

    /**
     * 生成 HTML 页面
     */
    private getHTMLPage(): string {
        return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>图片颜色选择器</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            background: #1a1a2e;
            color: #eee;
            display: flex;
            flex-direction: column;
            align-items: center;
            padding: 20px;
            min-height: 100vh;
        }
        h1 {
            color: #e94560;
            margin-bottom: 10px;
        }
        .subtitle {
            color: #888;
            margin-bottom: 20px;
            font-size: 14px;
        }
        .container {
            display: flex;
            gap: 20px;
            max-width: 1200px;
            width: 100%;
            flex-wrap: wrap;
            justify-content: center;
        }
        .image-container {
            background: #16213e;
            border-radius: 12px;
            padding: 20px;
            box-shadow: 0 8px 32px rgba(0,0,0,0.3);
            position: relative;
            overflow: auto;
            max-width: 100%;
        }
        .image-container img {
            display: block;
            max-width: 800px;
            max-height: 600px;
            cursor: crosshair;
            user-select: none;
        }
        .info-panel {
            background: #16213e;
            border-radius: 12px;
            padding: 20px;
            box-shadow: 0 8px 32px rgba(0,0,0,0.3);
            min-width: 280px;
            max-width: 400px;
            flex: 1;
            max-height: 600px;
            overflow-y: auto;
        }
        .info-panel h3 {
            color: #e94560;
            margin-bottom: 15px;
            border-bottom: 1px solid #333;
            padding-bottom: 10px;
        }
        .record-item {
            background: #1a1a3e;
            border-radius: 6px;
            padding: 8px 12px;
            margin-bottom: 6px;
            font-size: 13px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            font-family: 'Consolas', monospace;
        }
        .record-item .color-box {
            width: 24px;
            height: 24px;
            border-radius: 4px;
            border: 1px solid #444;
            display: inline-block;
        }
        .record-item .coords {
            color: #aaa;
        }
        .record-item .hex {
            color: #fff;
            font-weight: bold;
        }
        .stats {
            color: #888;
            font-size: 13px;
            margin-bottom: 10px;
        }
        .btn-group {
            display: flex;
            gap: 10px;
            margin-top: 10px;
            flex-wrap: wrap;
        }
        .btn {
            background: #e94560;
            color: white;
            border: none;
            padding: 8px 16px;
            border-radius: 6px;
            cursor: pointer;
            font-size: 13px;
            transition: background 0.2s;
        }
        .btn:hover {
            background: #c73652;
        }
        .btn-secondary {
            background: #2d4059;
        }
        .btn-secondary:hover {
            background: #3d5069;
        }
        .btn-success {
            background: #2ecc71;
        }
        .btn-success:hover {
            background: #27ae60;
        }
        .hover-info {
            position: fixed;
            background: rgba(0,0,0,0.85);
            padding: 8px 12px;
            border-radius: 6px;
            font-size: 13px;
            font-family: 'Consolas', monospace;
            pointer-events: none;
            z-index: 1000;
            display: none;
            border: 1px solid #444;
        }
        .empty-msg {
            color: #555;
            text-align: center;
            padding: 40px 0;
        }
        .footer {
            margin-top: 20px;
            color: #555;
            font-size: 12px;
        }
        .coords-display {
            background: #0d1b2a;
            padding: 8px 16px;
            border-radius: 6px;
            margin-top: 10px;
            font-family: 'Consolas', monospace;
            font-size: 14px;
            text-align: center;
            border: 1px solid #333;
        }
        .coords-display span {
            color: #e94560;
        }
        .filename {
            color: #555;
            font-size: 12px;
            margin-top: 5px;
            word-break: break-all;
        }
    </style>
</head>
<body>
    <h1>🎨 图片颜色选择器</h1>
    <p class="subtitle">点击图片任意位置记录坐标和颜色</p>
    
    <div class="container">
        <div class="image-container">
            <img id="image" src="/image" alt="点击选择颜色" />
            <div id="hoverInfo" class="hover-info"></div>
            <div class="coords-display" id="coordsDisplay">
                🖱️ 悬停查看坐标和颜色
            </div>
            <div class="filename" id="filename">${this.currentImagePath || '未加载图片'}</div>
        </div>
        
        <div class="info-panel">
            <h3>📋 记录列表</h3>
            <div class="stats">
                已记录: <span id="recordCount">0</span> 个点
            </div>
            <div id="recordList">
                <div class="empty-msg">暂无记录，点击图片添加</div>
            </div>
            <div class="btn-group">
                <button class="btn btn-success" onclick="exportJSON()">📥 导出 JSON</button>
                <button class="btn btn-secondary" onclick="clearRecords()">🗑️ 清除</button>
            </div>
        </div>
    </div>
    <div class="footer">按 Ctrl+C 停止服务器</div>

    <script>
        const img = document.getElementById('image');
        const hoverInfo = document.getElementById('hoverInfo');
        const coordsDisplay = document.getElementById('coordsDisplay');
        const recordList = document.getElementById('recordList');
        const recordCount = document.getElementById('recordCount');
        let records = [];

        // 获取图片的实际尺寸
        let imgNaturalWidth = 0;
        let imgNaturalHeight = 0;
        
        img.onload = function() {
            imgNaturalWidth = this.naturalWidth;
            imgNaturalHeight = this.naturalHeight;
            console.log('图片尺寸:', imgNaturalWidth, 'x', imgNaturalHeight);
        };

        // 获取坐标（考虑显示缩放）
        function getImageCoordinates(e) {
            const rect = img.getBoundingClientRect();
            const x = Math.round(((e.clientX - rect.left) / rect.width) * imgNaturalWidth);
            const y = Math.round(((e.clientY - rect.top) / rect.height) * imgNaturalHeight);
            return { x, y };
        }

        // 鼠标移动 - 显示坐标
        img.addEventListener('mousemove', function(e) {
            const { x, y } = getImageCoordinates(e);
            coordsDisplay.innerHTML = \`📍 坐标: <span>(${x}, ${y})</span>\`;
            
            // 显示浮动信息
            hoverInfo.style.left = (e.clientX + 15) + 'px';
            hoverInfo.style.top = (e.clientY - 10) + 'px';
            hoverInfo.style.display = 'block';
            hoverInfo.innerHTML = \`📍 (${x}, ${y})\`;
        });

        img.addEventListener('mouseleave', function() {
            hoverInfo.style.display = 'none';
        });

        // 点击 - 记录颜色
        img.addEventListener('click', async function(e) {
            const { x, y } = getImageCoordinates(e);
            
            try {
                const response = await fetch('/pick', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ x, y })
                });
                const data = await response.json();
                
                if (data.success) {
                    records.push(data.info);
                    updateRecordList();
                } else {
                    alert('坐标超出图片范围');
                }
            } catch (error) {
                console.error('记录失败:', error);
            }
        });

        function updateRecordList() {
            recordCount.textContent = records.length;
            
            if (records.length === 0) {
                recordList.innerHTML = '<div class="empty-msg">暂无记录，点击图片添加</div>';
                return;
            }
            
            recordList.innerHTML = records.map((r, i) => {
                const rgb = \`rgb(${r.rgb.r},${r.rgb.g},${r.rgb.b})\`;
                return \`
                    <div class="record-item">
                        <span>#${i+1}</span>
                        <span class="coords">(${r.x}, ${r.y})</span>
                        <span class="hex">${r.hex}</span>
                        <span class="color-box" style="background:${r.hex}"></span>
                    </div>
                \`;
            }).join('');
            
            // 滚动到底部
            recordList.scrollTop = recordList.scrollHeight;
        }

        function exportJSON() {
            if (records.length === 0) {
                alert('没有记录可导出');
                return;
            }
            window.open('/export', '_blank');
        }

        async function clearRecords() {
            if (records.length === 0) return;
            if (!confirm('确定要清除所有记录吗？')) return;
            
            await fetch('/clear', { method: 'POST' });
            records = [];
            updateRecordList();
        }

        // 保存到全局
        window.exportJSON = exportJSON;
        window.clearRecords = clearRecords;

        // 定期刷新记录
        async function fetchRecords() {
            try {
                const response = await fetch('/records');
                const data = await response.json();
                if (data.length !== records.length) {
                    records = data;
                    updateRecordList();
                }
            } catch (e) {}
        }
        setInterval(fetchRecords, 500);
    </script>
</body>
</html>
        `;
    }
}

export default ImageColorPicker;