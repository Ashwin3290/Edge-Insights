# yash-unified-edge-insights-backend

## LiteLLM Integration

This backend now uses **LiteLLM** instead of the direct ChatGoogleGenerativeAI integration. This provides better flexibility and standardization across different LLM providers.

### What Changed

- **Before**: Used `langchain_google_genai.ChatGoogleGenerativeAI`
- **After**: Uses `langchain_community.chat_models.ChatLiteLLM` with LiteLLM backend

### Key Benefits

1. **Unified Interface**: LiteLLM provides a consistent interface across different LLM providers
2. **Better Error Handling**: Improved error handling and retry mechanisms
3. **Cost Tracking**: Better token usage tracking and cost management
4. **Provider Flexibility**: Easy to switch between different LLM providers if needed

### How to Verify LiteLLM Implementation

#### 1. Check the Code Changes

- **main.py**: Look for `from langchain_community.chat_models import ChatLiteLLM`
- **requirements.txt**: Should include `litellm` dependency
- **Model initialization**: Uses `gemini/{SELECTED_MODEL}` format

#### 2. Run the Test Script

```bash
cd backend/yash-unified-edge-insights-backend-server
python test_litellm_integration.py
```

This will run comprehensive tests to verify:
- Basic LiteLLM functionality
- SQL context handling
- Scope check functionality

#### 3. Check Environment Variables

The same environment variables are used:
- `GOOGLE_API_KEY`: Your Google API key
- `SELECTED_MODEL`: The Gemini model to use (e.g., `gemini-1.5-flash`)

#### 4. Monitor Logs

When running the application, you should see:
- LiteLLM verbose logging (if enabled)
- Model format: `gemini/{model_name}`
- No references to ChatGoogleGenerativeAI

### Configuration

The LiteLLM integration is configured in the `SupabaseReActChatbot` class:

```python
# Initialize LiteLLM with Google Gemini
litellm.set_verbose = True
os.environ["GOOGLE_API_KEY"] = google_api_key

self.llm = ChatLiteLLM(
    model=f"gemini/{SELECTED_MODEL}",
    temperature=0,
    api_key=google_api_key,
    custom_llm_provider="gemini"
)
```

### Troubleshooting

If you encounter issues:

1. **Import Errors**: Make sure `litellm` is installed: `pip install litellm`
2. **API Key Issues**: Verify your `GOOGLE_API_KEY` is set correctly
3. **Model Format**: Ensure model name uses `gemini/` prefix
4. **Run Tests**: Use the test script to identify specific issues

### Backward Compatibility

The API endpoints and functionality remain exactly the same. Only the underlying LLM implementation has changed from ChatGoogleGenerativeAI to ChatLiteLLM.
