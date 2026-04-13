from src.rag_pipeline import generate_answer

query = "Explain transformer architecture"

response = generate_answer(query)

print("\nAnswer:\n")
print(response)