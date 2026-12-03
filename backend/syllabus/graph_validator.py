def validate_concept_graph(concept_ids, relationships):
    concept_ids = set(concept_ids)
    graph = {concept_id: [] for concept_id in concept_ids}

    for prerequisite, concept in relationships:
        if prerequisite not in concept_ids:
            raise ValueError(
                f"Prerequisite concept does not exist: {prerequisite}"
            )

        if concept not in concept_ids:
            raise ValueError(
                f"Concept does not exist: {concept}"
            )

        if prerequisite == concept:
            raise ValueError("A concept cannot be its own prerequisite.")

        graph[prerequisite].append(concept)

    visited = set()
    active = set()

    def detect_cycle(node):
        if node in active:
            return True

        if node in visited:
            return False

        active.add(node)

        for neighbour in graph[node]:
            if detect_cycle(neighbour):
                return True

        active.remove(node)
        visited.add(node)

        return False

    for node in graph:
        if detect_cycle(node):
            raise ValueError("Circular prerequisite relationship detected.")

    return True