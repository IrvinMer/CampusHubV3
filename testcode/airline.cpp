#include "airline.h"
#include <fstream>
#include <sstream>
#include <algorithm>

// Load network data from the file
void Airline::loadNetwork(const std::string& filename) {
    std::ifstream file(filename);
    if (!file.is_open()) {
        std::cerr << "Error: Could not open file " << filename << std::endl;
        return;
    }

    std::string line;
    int cityIndex = 1;

    // Read the file line by line
    while (std::getline(file, line)) {
        std::istringstream iss(line);
        std::string cityName;
        int outDegree, destination;

        // Read city name and out-degree
        iss >> cityName >> outDegree;

        // Map the city name to its index
        cityNames[cityIndex] = cityName;

        // Add destinations to the adjacency list
        while (iss >> destination) {
            adjList[cityIndex].push_back(destination);
        }
        cityIndex++;
    }

    file.close();
}

// Display the adjacency list representation of the network
void Airline::displayNetwork() {
    for (const auto& city : adjList) {
        std::cout << city.first << ": " << cityNames[city.first] << " --> ";
        for (const auto& dest : city.second) {
            std::cout << cityNames[dest] << " ";
        }
        std::cout << std::endl;
    }
}

// Helper function to reconstruct the path from BFS
std::vector<int> Airline::reconstructPath(int start, int destination, std::unordered_map<int, int>& parent) {
    std::vector<int> path;
    for (int at = destination; at != -1; at = parent[at]) {
        path.push_back(at);
    }
    std::reverse(path.begin(), path.end());
    return path;
}

// Find and print the shortest path using BFS
void Airline::findShortestPath(int start, int destination) {
    std::queue<int> q;                           // Queue for BFS
    std::unordered_map<int, int> parent;         // Map to store the parent of each node
    std::unordered_map<int, bool> visited;       // Map to track visited nodes

    // Initialize visited and parent maps
    for (const auto& city : cityNames) {
        visited[city.first] = false;
        parent[city.first] = -1;
    }

    // Start BFS from the source node
    visited[start] = true;
    q.push(start);

    while (!q.empty()) {
        int current = q.front();
        q.pop();

        if (current == destination) {
            break;
        }

        for (int neighbor : adjList[current]) {
            if (!visited[neighbor]) {
                visited[neighbor] = true;
                parent[neighbor] = current; // Track the parent of the neighbor
                q.push(neighbor);
            }
        }
    }

    // If the destination was reached, reconstruct and display the path
    if (visited[destination]) {
        std::vector<int> path = reconstructPath(start, destination, parent);
        std::cout << "Shortest path: " << std::endl;
        for (size_t i = 0; i < path.size(); ++i) {
            std::cout << i + 1 << ". " << cityNames[path[i]] << std::endl;
            if (i < path.size() - 1) {
                std::cout << "   |\n   v\n";
            }
        }
    } else {
        std::cout << "No path found from " << cityNames[start] << " to " << cityNames[destination] << "." << std::endl;
    }
}
