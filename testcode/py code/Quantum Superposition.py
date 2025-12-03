from qiskit import QuantumCircuit, transpile
from qiskit.providers.aer import AerSimulator
from qiskit.visualization import plot_histogram

qc_superposition = QuantumCircuit(1, 1)
qc_superposition.h(0)
qc_superposition.measure([0], [0])
simulator = AerSimulator()
compiled_circuit = transpile(qc_superposition, simulator)
job = simulator.run(compiled_circuit, shots=1024)
result = job.result()
counts = result.get_counts(qc_superposition)
print("Measurement counts:", counts)
plot_histogram(counts, title="Superposition Measurement").show()