import faiss
import numpy as np
import pickle


def create_faiss_index(embeddings):

    dimension = embeddings.shape[1]

    index = faiss.IndexFlatL2(dimension)

    index.add(embeddings)

    return index


def save_index(index, chunks):

    faiss.write_index(
        index,
        "data/faiss_index.bin"
    )

    with open(
        "data/chunks.pkl",
        "wb"
    ) as f:

        pickle.dump(chunks, f)


def load_index():

    index = faiss.read_index(
        "data/faiss_index.bin"
    )

    with open(
        "data/chunks.pkl",
        "rb"
    ) as f:

        chunks = pickle.load(f)

    return index, chunks