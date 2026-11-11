# Your CNN-LSTM model files

Copy your 3 files into these exact locations:

```
src/detection-service/
├── models/
│   └── v1.0/
│       └── model.keras           ← your trained model (.keras or .h5)
│
└── inference/
    ├── video_processor.py        ← your framing / preprocessing code
    └── cnn_lstm.py               ← your model architecture definition
```

## Steps

1. **Copy files**
   - `model.keras` or `model.h5` → `src/detection-service/models/v1.0/`
   - `video_processor.py` → `src/detection-service/inference/video_processor.py` (replace placeholder)
   - `cnn_lstm.py` → `src/detection-service/inference/cnn_lstm.py` (replace placeholder)

2. **Install Python dependencies** (Windows — use `py -m pip`, not `pip`)
   ```bash
   cd src/detection-service
   py -m pip install -r requirements.txt
   ```

3. **Start the local detection service**
   ```bash
   npm run detection-service
   ```
   Runs at http://localhost:8000

4. **Start Next.js** (separate terminal)
   ```bash
   npm run dev
   ```

5. **Test** — Dashboard → upload video → runs through your CNN-LSTM model

## What your files need to expose

### `video_processor.py`
One function that takes a video path and returns frame data for the model:
- `process_video(video_path)` or
- `extract_frames(video_path)` or
- `preprocess_video(video_path)`

### `cnn_lstm.py`
Model architecture (only needed if using weights-only `.h5` without full model):
- `build_model()` or `create_model()` or `get_model()`
- Optional: `CUSTOM_OBJECTS = {...}` for custom Keras layers

## Privacy

- Video is sent only to `localhost:8000` (your own machine)
- Not uploaded to cloud servers
- Results saved in browser localStorage only
