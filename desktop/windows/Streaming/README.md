# Модели AURA Streaming Tools

Дистрибутив включает [MediaPipe Tasks Vision 0.10.32](https://www.npmjs.com/package/@mediapipe/tasks-vision/v/0.10.32). Бандл `vision_bundle.cjs` скопирован под именем `assets/vision.js`; сопутствующие JS и WASM — из каталога пакета `wasm/`. [Текст лицензии](LICENSE-MediaPipe.txt)

Модели из каталога MediaPipe. Эти адреса используются для получения исходных артефактов во время разработки. Готовый клиент берёт модели из ресурсов своей сборки.

- [Selfie Segmenter float16, v1](https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite)
- [BlazeFace Short Range float16, v1](https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite)
