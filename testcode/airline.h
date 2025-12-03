#ifndef AIRLINE_H
#define AIRLINE_H

#include <iostream>
#include <vector>
#include <map>
#include <string>
#include <queue>
#include <unordered_map>

class Airline {
private:
    std::map<int, std::vector<int>> adjList; // Adjacency list representation
    std::map<int, std::string> cityNames;   // Map of city numbers to names

    // Helper function to reconstruct the path
    std::vector<int> reconstructPath(int start, int destination, std::unordered_map<int, int>& parent);

public:
    // Function to load the network from a file
    void loadNetwork(const std::string& filename);

    // Function to display the adjacency list
    void displayNetwork();

    // Function to find the shortest path using BFS
    void findShortestPath(int start, int destination);
};

#endif
