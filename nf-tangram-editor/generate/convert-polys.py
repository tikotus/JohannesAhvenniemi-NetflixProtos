import json
import sys

def convert_polygons(input_file):
    with open(input_file, 'r') as f:
        data = json.load(f)
    
    final_polygons = data.get("final_polygons", [])
    
    converted_polygons = []
    
    for polygon in final_polygons:
        converted_polygon = [{"x": round(point[0], 6), "y": round(point[1], 6)} for point in polygon]
        converted_polygons.append(converted_polygon)
    
    output_data = {"polygons": converted_polygons}
    
    print(json.dumps(output_data, indent=2))

if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("Usage: python convert_polygons.py <input_file>")
    else:
        input_file = sys.argv[1]
        convert_polygons(input_file)
