# Step 1: Import necessary libraries
import matplotlib.pyplot as plt
from sklearn.datasets import make_blobs
from sklearn.cluster import KMeans

# Step 2: Generate sample data
# We are creating a dataset with 300 samples, 2 features (for a 2D plot),
# and 4 distinct groups (centers) to be found.
X, y_true = make_blobs(n_samples=300, centers=4, cluster_std=0.70, random_state=0)

# Step 3: Create and train the K-Means model
# We tell the algorithm to find 4 clusters (n_clusters=4).
# 'init' is the method for initialization, 'k-means++' is a smart way to start.
# 'n_init' specifies the number of times the algorithm will be run with different centroid seeds.
# 'random_state' ensures reproducibility.
kmeans = KMeans(n_clusters=4, init='k-means++', n_init=10, random_state=0)

# Fit the model to the data and predict the cluster for each point
y_kmeans = kmeans.fit_predict(X)

# Step 4: Visualize the results
# Plot the data points, colored by their assigned cluster
plt.scatter(X[:, 0], X[:, 1], c=y_kmeans, s=50, cmap='viridis')

# Plot the cluster centers (centroids)
centers = kmeans.cluster_centers_
plt.scatter(centers[:, 0], centers[:, 1], c='red', s=200, alpha=0.75, marker='X', label='Centroids')

plt.title('K-Means Clustering')
plt.xlabel('Feature 1')
plt.ylabel('Feature 2')
plt.legend()
plt.grid(True)
plt.show() 