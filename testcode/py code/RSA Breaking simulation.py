import math
from fractions import Fraction
from qiskit import QuantumCircuit, transpile, AerSimulator
from qiskit.quantum_info import quantum_info

def modular_exponentiation(a, x, N):
    result = 1
    a = a % N
    while x > 0:
        if x % 2 == 1:
            result = (result * a) % N
        a = (a * a) % N
        x //= 2
    return result

def qft_dagger(n):
    qc = QuantumCircuit(n, name='QFT†')
    for j in range(n):
        for k in range(j):
            qc.cp(-math.pi/float(2**(j-k)), k, j)
        qc.h(j)
    qc.swap_registers(range(n))
    return qc


def shor_period_finding(N, a):
    n_qubits = math.ceil(math.log2(N)) * 2
    control_qubits = QuantumCircuit(n_qubits, name='control')
    target_qubits = QuantumCircuit(n_qubits, name='target')
    qc = QuantumCircuit(n_qubits, n_qubits)
    for q in range(n_qubits):
        qc.h(q)
    for x in range(1 << n_qubits):
        if modular_exponentiation(a, x, N) == 1:
            period = x
            print(f"Simulated period found (classical check): r = {period}")
            return period
    return None

def find_factors(N, r, a):
    if r is None or r % 2 != 0:
        return None, None
    x = modular_exponentiation(a, r // 2, N)
    factor1 = math.gcd(x - 1, N)
    factor2 = math.gcd(x + 1, N)
    if factor1 != 1 and factor1 != N and factor2 != 1 and factor2 != N and factor1 * factor2 == N:
        return factor1, factor2
    return None, None

N = 15
a = 7
print(f"Trying to factor N = {N} with a = {a}")
r = shor_period_finding(N, a)
if r:
    print(f"Found period: r = {r}")
    factor1, factor2 = find_factors(N, r, a)
    if factor1 and factor2:
        print(f"Factors found: {factor1} and {factor2}")
    else:
        print("Could not find factors with the obtained period.")
else:
    print("Could not find a suitable period.")