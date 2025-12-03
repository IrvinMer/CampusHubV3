from qiskit import QuantumCircuit, transpile
from qiskit.providers.aer import AerSimulator
from qiskit.visualization import plot_histogram

qc_entanglement = QuantumCircuit(2, 2)
qc_entanglement.h(0)
qc_entanglement.cx(0, 1)
qc_entanglement.measure([0, 1], [0, 1])
simulator = AerSimulator()
compiled_circuit = transpile(qc_entanglement, simulator)
job = simulator.run(compiled_circuit, shots=1024)
result = job.result()
counts = result.get_counts(qc_entanglement)
print("Measurement counts:", counts)
plot_histogram(counts, title="Entanglement Measurement").show()