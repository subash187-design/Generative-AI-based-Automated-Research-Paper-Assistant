import streamlit as st
from src.rag_pipeline import generate_answer, retrieve

st.set_page_config(
    page_title="Research Paper Assistant",
    layout="wide"
)

st.title("📚 Generative AI Research Assistant")

query = st.text_input(
    "Enter your research question:"
)

if st.button("Generate Answer"):

    if query:

        with st.spinner("Generating answer..."):

            answer = generate_answer(query)

            st.subheader("📖 Answer")

            st.write(answer)

            # Show retrieved chunks
            st.subheader("📄 Retrieved Context")

            contexts = retrieve(query)

            for i, ctx in enumerate(contexts):

                with st.expander(f"Chunk {i+1}"):

                    st.write(ctx)

    else:

        st.warning("Please enter a question.")