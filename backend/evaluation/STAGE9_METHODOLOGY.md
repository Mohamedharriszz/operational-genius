# Stage 9 Benchmark Methodology

## Dataset
Ten synthetic logistics scenarios with expected risk labels and safety requirements.

## Single-agent
Compare predicted risk against expected risk. Check approval requirement and ensure execution remains disabled.

## Multi-agent
Evaluate risk classification, five-agent workflow completion, required output fields, policy evidence and safety controls.

## RAG
Eight predefined operational questions. Evaluate expected source-document retrieval and keyword coverage. Similarity is recorded as supporting information, not treated as proof of correctness.

## Execution
Test two permitted simulated actions and two prohibited actions. Confirm prohibited actions raise ValueError.

## Measurement limitations
All timings are local Colab measurements. These benchmarks do not measure production network latency, concurrent-user performance, or real-world business accuracy. Synthetic scenarios and the small knowledge base limit generalization.

## Safety
No actual carrier messages or external business actions are sent during these benchmarks.
