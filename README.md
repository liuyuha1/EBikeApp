# EBike V3.4 App（iOS / Android 跨平台 120 fps）

基于 **Expo SDK 58 + React Native 0.88 + Reanimated 4 + Skia (Metal GPU)** 构建，完整复刻 MOTINOVA 消费级骑行界面与动效，并完整接入 `ebike_server.py` 全部协议（支持 **局域网 8 kHz 高速 / 公网 156.233.233.7 / 离线演示** 三种模式）。

## 已集成的核心页面与功能

- **消费级骑行主流程（MOTINOVA 风格）**
  - **启动页**：7 层山景 WebP 错峰升起动效 + 品牌入场（支持在「我的」里重播）
  - **首页**：浮动车型 Hero、实时电量/续航（由 `Vbus` 估算）、助力模式、单次/总里程、一键开始骑行
  - **实时骑行**：6 档助力对应的 6 格山景 0.9 s 交叉淡入 + **Skia GPU 26 条风阻流线**（随车速实时加速、停车静止）+ 超大车速数字（点速度可暂停）+ 距离/时长/续航/踏频 + 实时电压/电流/功率
  - **助力模式**：OFF / ECO / NORM / SPORT / TURBO / SMART 六档卡片 + 触感反馈
  - **骑行详情**：SVG 轨迹描边动画 + 4 格统计 + 助力占比环形图与堆叠条 + 历史记录
  - **服务 / 车辆健康诊断 / 电机诊断**：实时故障、4 格车辆快照、铜温/坡度/负载/`Rs` 监测、一键 `rprobe`
  - **连接与服务器**：雷达动效 + 局域网/公网/离线演示切换 + 车端接入开关 + 100~8000 Hz 速率切换 + 固件识别
  - **我的与设置**：车辆改名、公制/英制切换、浅色/深色/跟随系统主题、风阻流线/场景随助力/减弱动效开关
- **完整工程实验室（替代原网页全部工程功能）**
  - **波形**：Skia 120 fps 八通道双屏示波器（暂停/时基/4 套通道预设/24 路信号自由分配）
  - **档位**：25 A 相流 / 30 A 软过流 / 3-5 档比例 / S 曲线轮速 / 加速度 / UVP-OVP / 温控读写与出厂恢复
  - **校准**：母线电压校准（万用表输入框默认留空「待输实测」，不再默认 32 V 标红）+ 三相零偏体检 + 直流打流与钳表校准
  - **探底**：最高 40 A 阶梯硬件极限探底 + 一键清除阻塞 + 紧急停机
  - **辨识**：电机 `Rs/Ld/Lq/ψf` 一键辨识 + 电机播歌 + `WebTest` 控转
  - **OTA**：三套最新固件预设一键刷写 + 本地 `.bin` 上传无线升级

---

## 方式一：30 秒在 iPhone 上直接预览（0 元、不用 Mac、永不过期）

1. 在 iPhone App Store 搜索安装免费的 **Expo Go**；
2. 确保 iPhone 和这台 Windows 电脑连在同一个 Wi-Fi；
3. 双击本目录下的 **`启动iOS预览.bat`**；
4. 用 iPhone 原生相机扫描终端里的二维码即可打开（默认进入离线演示模式；点「服务 → 连接车辆」即可填电脑局域网 IP 如 `http://192.168.0.xxx:18082` 或直接切公网 `http://156.233.233.7`）。

## 方式二：免费云端出 120 fps 独立 iOS `.ipa` + 安卓 `.apk`（0 元、不用 Mac）

本工程已在 `app.json` 开启 `CADisableMinimumFrameDurationOnPhone: true`（解锁 iPhone ProMotion 120 Hz）及局域网/HTTP 白名单，并内置了 `.github/workflows/build-mobile.yml`：

1. 将本目录推送到你的 **GitHub 公开仓库**；
2. 打开仓库的 **Actions** 页签，等待 `Build iOS (.ipa) & Android (.apk)` 自动运行完成（约 8–12 分钟，GitHub 公开仓库 macOS 云端构建完全免费）；
3. 在产物（Artifacts）里下载：
   - **`EBikeApp-iOS-120fps-unsigned.ipa`**：在 Windows 上用免费的 **Sideloadly** 或 **SideStore**（普通免费 Apple ID）安装到 iPhone，开启满血 120 fps 独立 App；
   - **`EBikeApp-Android.apk`**：直接发到安卓手机安装。
