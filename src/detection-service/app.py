"""Hugging Face Spaces (Gradio / ZeroGPU SDK) entrypoint mounting our FastAPI routes."""

from fastapi import FastAPI
import gradio as gr
import spaces

from routers import predict


@spaces.GPU
def _gpu_status():
    import torch
    return f"PyTorch {torch.__version__} (CUDA: {torch.cuda.is_available()})"


with gr.Blocks(title="DeepFake Detection Service") as demo:
    gr.Markdown(
        "# DeepFake Detection Service\n"
        "FastAPI + PyTorch (`EfficientNet-B4` + Grad-CAM++) backend is running.\n\n"
        "- `POST /predict/features` — Split-inference endpoint\n"
        "- `POST /predict/upload` — Direct video upload endpoint\n"
        "- `GET /docs` — Interactive OpenAPI docs"
    )
    status_btn = gr.Button("Check GPU Status")
    status_out = gr.Textbox(label="Runtime")
    status_btn.click(fn=_gpu_status, outputs=status_out)

if __name__ == "__main__":
    demo.launch(prevent_thread_lock=True)

    # Prepend /gradio_api/predict/* routes so Gradio 6's Node.js proxy forwards them to Python
    api_sub = FastAPI()
    api_sub.include_router(predict.router, prefix="/gradio_api")

    cfg = getattr(getattr(demo, "server", None), "config", None)
    target_app = (
        getattr(demo, "app", None)
        or getattr(cfg, "loaded_app", None)
        or getattr(cfg, "app", None)
    )
    if target_app is not None and hasattr(target_app, "router"):
        target_app.router.routes[:0] = api_sub.routes
        print("Mounted /predict routes before Gradio catch-all on:", type(target_app))
    else:
        print("WARNING: Could not find FastAPI app on Gradio demo:", type(target_app))

    demo.block_thread()
