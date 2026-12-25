import os
import sys

try:
    from huggingface_hub import HfApi, login
except ImportError:
    print("Installing huggingface_hub...")
    os.system(f"{sys.executable} -m pip install huggingface_hub")
    from huggingface_hub import HfApi, login

def main():
    print("========================================")
    print("🚀 AETHER-SAR Hugging Face Deployer 🚀")
    print("========================================")
    print("1. Create an account at https://huggingface.co")
    print("2. Create a new Space (Gradio -> Blank, CPU Basic)")
    print("3. Get your Access Token from Settings -> Access Tokens (Ensure it has WRITE permission)")
    print("----------------------------------------")
    
    hf_token = input("\nPaste your Hugging Face Access Token: ").strip()
    if not hf_token:
        print("Error: Token cannot be empty.")
        return

    space_name = input("Paste your Space Repo ID (e.g., your-username/aether-sar-backend): ").strip()
    if not space_name:
        print("Error: Space name cannot be empty.")
        return

    print("\nLogging in to Hugging Face...")
    login(token=hf_token)
    
    api = HfApi()
    
    print(f"\nUploading the entire backend folder (including 500MB AI model) to {space_name}...")
    print("This may take 5-10 minutes depending on your internet speed. Please do not close the window.")
    
    try:
        # Upload the entire backend directory, ignoring unnecessary files
        api.upload_folder(
            folder_path=".",
            repo_id=space_name,
            repo_type="space",
            ignore_patterns=[
                "__pycache__/*",
                ".venv/*",
                "scripts/*",
                "*.ipynb",
                "deploy_to_hf.py",
                ".python-version",
                ".env*",
                "*.json",
                "*.pem",
                ".gradio/*",
                "data/*",
            ]
        )
        print("\n✅ Upload Complete! Your AETHER-SAR backend is now live on Hugging Face!")
        print(f"URL: https://huggingface.co/spaces/{space_name}")
        print("\nNext Step:")
        print("Go to Settings -> Variables and secrets in your Space and add your API Keys:")
        print("- CLOUDINARY_URL")
        print("- FIREBASE_CREDENTIALS_JSON")
    except Exception as e:
        print(f"\n❌ Error during upload: {e}")

if __name__ == "__main__":
    main()
