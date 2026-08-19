import gradio as gr
from app.main import app
import spaces

@spaces.GPU
def health_check():
    return "AETHER-SAR FastAPI Backend is running securely on Hugging Face ZeroGPU!"

# Hugging Face Spaces ZeroGPU requires a @spaces.GPU Gradio interface to keep the Space alive.
# We mount a dummy Gradio UI to the root path, but all our FastAPI /api/ routes remain fully active!
demo = gr.Interface(
    fn=health_check,
    inputs=None,
    outputs="text",
    title="AETHER-SAR Production API Server"
)

# Mount the Gradio app to the root of the FastAPI app
app = gr.mount_gradio_app(app, demo, path="/")
