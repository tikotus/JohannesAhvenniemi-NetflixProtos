import json
import sys

N = sys.argv[1] if len(sys.argv) > 1 else 100

def read_polygons_from_file(filename):
    with open(filename, 'r') as file:
        data = json.load(file)
    return data['final_polygons']

def calculate_bounding_box(polygons):
    min_x = float('inf')
    min_y = float('inf')
    max_x = float('-inf')
    max_y = float('-inf')

    for polygon in polygons:
        for point in polygon:
            x, y = point
            if x < min_x:
                min_x = x
            if y < min_y:
                min_y = y
            if x > max_x:
                max_x = x
            if y > max_y:
                max_y = y

    return min_x, min_y, max_x, max_y

def split_into_quadrants(min_x, min_y, max_x, max_y):
    mid_x = (min_x + max_x) / 2
    mid_y = (min_y + max_y) / 2
    quadrants = {
        'Q1': (mid_x, mid_y, max_x, max_y),
        'Q2': (min_x, mid_y, mid_x, max_y),
        'Q3': (min_x, min_y, mid_x, mid_y),
        'Q4': (mid_x, min_y, max_x, mid_y),
    }
    return quadrants

def calculate_centroid(polygon):
    x_coords = [point[0] for point in polygon]
    y_coords = [point[1] for point in polygon]
    centroid_x = sum(x_coords) / len(polygon)
    centroid_y = sum(y_coords) / len(polygon)
    return centroid_x, centroid_y

def get_quadrant(centroid, quadrants):
    cx, cy = centroid
    distances = {}
    for key, (qx_min, qy_min, qx_max, qy_max) in quadrants.items():
        q_center_x = (qx_min + qx_max) / 2
        q_center_y = (qy_min + qy_max) / 2
        distance = ((cx - q_center_x) ** 2 + (cy - q_center_y) ** 2) ** 0.5
        distances[key] = distance
    return min(distances, key=distances.get)

def assign_polygons_to_quadrants(polygons, quadrants):
    quadrant_polygons = {'Q1': [], 'Q2': [], 'Q3': [], 'Q4': []}

    for polygon in polygons:
        centroid = calculate_centroid(polygon)
        closest_quadrant = get_quadrant(centroid, quadrants)
        quadrant_polygons[closest_quadrant].append(polygon)
    
    return quadrant_polygons

def main(filename):
    # Step 1: Read polygons from file
    polygons = read_polygons_from_file(filename)

    # Step 2: Calculate bounding box
    min_x, min_y, max_x, max_y = calculate_bounding_box(polygons)

    # Step 3: Split bounding box into quadrants
    quadrants = split_into_quadrants(min_x, min_y, max_x, max_y)

    # Step 4: Assign polygons to closest quadrant
    quadrant_polygons = assign_polygons_to_quadrants(polygons, quadrants)

    # Step 5: Format output
    output = [
        quadrant_polygons['Q4'],
        quadrant_polygons['Q3'],
        quadrant_polygons['Q2'],
        quadrant_polygons['Q1']
    ]

    # Print the output as a JSON array
    # print(json.dumps(output, indent=4))
    output_filename = f"level-{N}.json"
    with open(output_filename, "w") as f:
        json.dump(output, f)


if __name__ == "__main__":
    if len(sys.argv) != 3:
        print("Usage: python script.py <index> <input_json_file>")
        sys.exit(1)

    input_file = sys.argv[2]
    main(input_file)
