# Chat image generation

Teachers and students with product access can request an image in a normal chat when the state
enables image generation and has an image model. Chat uses the same default model as the image tab.
The normal chat input checks still apply. The tool skips the image tab's additional safety check
on the generated prompt and reference images, as specified in the [scope](../../specs/chat-image-generation.md#scope).

## From tool call to answer

1. The model gets one attempt per reply and can select up to four images from this conversation by file ID.
2. Both entry points call `generateAndStoreImage`. After the API key is charged, the service reports the
   cost before saving the file. The image tab records it immediately. Chat records the agent loop's
   usage even if saving the reply or linking the file fails.
3. The tool returns `{ fileId }`. Chat links that file to the assistant message and shows the tool result
   in AI activity. The model places the image using `![description](attachment://<fileId>)`.
4. The original stays unmarked for future edits. The authenticated image route supplies the original
   to the client, which adds the AI marker to the displayed copy.

## Copy and read-aloud

Rich copy includes the marked image even in speech-only mode. Plain text keeps the surrounding text.
Read-aloud uses the image description at its position in the answer, defaulting to “Generiertes Bild”.

## Word downloads

Message and conversation downloads embed each reply's own marked image at its Markdown position.
An earlier image used as input stays in its original reply.

## Generated documents

The document tool can reference images from the whole conversation. DOCX, PDF, PPTX and HTML
renderers load only referenced images and bake the AI marker into generated images before resizing.
See [Document generation](document-generation.md).
