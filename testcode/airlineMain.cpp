#include "airline.h"

int main() {
    Airline airline;

    // Prompt user for the name of the network file
    std::string filename;
    std::cout << "Enter name of network file: ";
    std::cin >> filename;

    // Load the network from the file
    airline.loadNetwork(filename);

    // Display the adjacency list
    airline.displayNetwork();

    char more;
    do {
        int start, destination;

        // Prompt user for start and destination cities
        std::cout << "Number of start city? ";
        std::cin >> start;
        std::cout << "Number of destination? ";
        std::cin >> destination;

        // Find and display the shortest path
        airline.findShortestPath(start, destination);

        // Ask if the user wants to find more paths
        std::cout << "More (Y or N)? ";
        std::cin >> more;
    } while (more == 'Y' || more == 'y');

    return 0;
}
