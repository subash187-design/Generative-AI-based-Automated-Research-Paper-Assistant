from src.ingest import load_all_pdfs
from src.chunk import chunk_documents
from src.embed import generate_embeddings
from src.vector_store import (
    create_faiss_index,
    save_index
)

print("Loading PDFs...")
documents = load_all_pdfs()

print("Chunking text...")
chunks = chunk_documents(documents)

print("Generating embeddings...")
embeddings = generate_embeddings(chunks)

print("Creating FAISS index...")
index = create_faiss_index(embeddings)

print("Saving index...")
save_index(index, chunks)

print("Done!")