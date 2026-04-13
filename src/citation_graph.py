import networkx as nx

graph = nx.DiGraph()


def add_citation(paper_a, paper_b):

    graph.add_edge(
        paper_a,
        paper_b
    )


def get_citations(paper):

    return list(
        graph.successors(paper)
    )