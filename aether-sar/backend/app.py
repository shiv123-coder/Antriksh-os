import gradio as gr
from app.main import app

def health_check():
    return "AETHER-SAR FastAPI Backend is running successfully on Hugging Face Spaces!"

# Hugging Face Spaces Gradio SDK requires a Gradio interface to pass the deployment health checks.
# We mount a simple dummy Gradio UI to the root path, but all our FastAPI /api/ routes remain fully active!
demo = gr.Interface(
    fn=health_check,
    inputs=None,
    outputs="text",
    title="AETHER-SAR Production API Server"
)

# Mount the Gradio app to the root of the FastAPI app
app = gr.mount_gradio_app(app, demo, path="/")
