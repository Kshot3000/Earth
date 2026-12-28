import json
W = ['body', 'wheel_FL', 'wheel_FR', 'wheel_RL', 'wheel_RR']
N = ['paint', 'glass', 'trim', 'tire', 'rim', 'light_front', 'light_rear']
V = dict(max_tris=15000, lod=1500, nodes=W, mats=N, only=N)
def S(l, w, h): return dict(size=dict(length=l, width=w, height=h))
O = lambda t=1500: dict(max_tris=t, nodes=['body'], max_kb=300, max_mats=3)
P = dict(max_tris=5000, lod=800, max_kb=400, nodes=['body', 'head'] + [a + s for a in ('upper_arm_', 'forearm_', 'thigh_', 'shin_') for s in 'LR'], mats=['skin', 'hair', 'jacket', 'trousers', 'shoes'], only=['skin', 'hair', 'jacket', 'trousers', 'shoes', 'trim', 'white'])
six = W + ['wheel_RL2', 'wheel_RR2']
D = {
 'sedan': {**S(4.85, 2.1, 1.45), **V}, 'hatchback': {**S(4.2, 2.03, 1.48), **V}, 'suv': {**S(4.75, 2.17, 1.75), **V},
 'pickup': {**S(5.85, 2.4, 1.93), **V}, 'van': {**S(5.6, 2.4, 2.5), **V}, 'police': {**S(4.95, 2.15, 1.62), **V, 'mats': N + ['light_blue'], 'only': N + ['light_blue']},
 'city_bus': {**S(12.2, 2.6, 3.2), **V}, 'school_bus': {**S(11, 2.45, 3.1), **V}, 'semi': {**S(7.2, 2.5, 3.8), **V, 'nodes': six}, 'streetcar': {**S(14.1, 2.54, 3.6), 'max_tris': 15000, 'lod': 1500, 'nodes': ['body'], 'mats': ['paint', 'glass']},
 'light_plane': {**S(8.3, 11, 2.7), 'max_tris': 12000, 'nodes': ['body', 'prop'], 'mats': ['paint', 'glass']}, 'airliner': {**S(39.5, 35.8, 12.5), 'max_tris': 18000, 'nodes': ['body'], 'mats': ['paint', 'glass']}, 'helicopter': {**S(11.8, 10.2, 3.2), 'max_tris': 12000, 'nodes': ['body', 'rotor', 'tail_rotor'], 'mats': ['paint', 'glass']},
 'pole': {**S(.85, 2.3, 10.5), **O(), 'max_mats': 4}, 'fountain': {**S(6, 6, 2.6), **O(3000)}, 'watertower': {**S(17, 17, 38), **O(4000), 'max_mats': 4},
 'traffic_signal': {'one_sided': 1, **S(.75, 6.1, 6.15), **O(), 'nodes': ['body'] + [c + n for c in ('red_', 'amber_', 'green_') for n in '12'], 'max_mats': 6}, 'street_light': {**S(2.9, .4, 8.85), **O(), 'mats': ['steel', 'light_front']}, 'stop_sign': {**S(.1, .78, 2.95), **O()}, 'hydrant': {**S(.4, .5, .8), **O()}, 'bench': {**S(.65, 1.8, .85), **O()}, 'mailbox': {**S(.6, .55, 1.3), **O()}, 'power_pole': {**S(.8, 2.4, 11.1), **O()},
 'bicycle': {**S(1.75, .6, 1.05), 'max_tris': 6000, 'nodes': ['body', 'wheel_FL', 'wheel_RL'], 'mats': ['paint', 'trim', 'tire', 'rim'], 'only': N},
 'maple': {**S(9, 9, 12), **O(9000), 'mats': ['bark', 'leaf'], 'nodes': ['body', 'leaves']}, 'maple_bare': {**S(9, 9, 12), **O(6000), 'mats': ['bark']}, 'spruce': {**S(6, 6, 14), **O(9000), 'mats': ['bark', 'leaf']},
 'frame_house': {**S(11.8, 7.6, 8.7), **O(10000), 'max_mats': 8},
 'frame_house_2': {**S(12, 8.4, 9.2), **O(10000), 'max_mats': 8}, 'school': {**S(25, 46, 16), **O(12000), 'max_mats': 8}, 'gas_station': {**S(26, 20, 5.6), **O(9000), 'max_mats': 8}, 'factory': {**S(41, 25, 15), **O(12000), 'max_mats': 8},
 'church': {**S(27, 12.4, 24), **O(10000), 'max_mats': 8}, 'bus_shelter': {**S(1.7, 3.8, 2.6), **O(3000), 'max_mats': 5}, 'fishing_boat': {**S(10.6, 3.6, 5.2), **O(7000), 'max_mats': 8},
 'garage': {**S(6.6, 4.6, 4.1), **O(5000), 'max_mats': 8}, 'tavern': {**S(17.2, 8.4, 9), **O(10000), 'max_mats': 8}, 'sailboat': {**S(8.2, 2.7, 11.5), **O(6000), 'max_mats': 8},
 'ranch_house': {**S(9.9, 12, 4.7), **O(4000), 'max_mats': 7}, 'cape_cod': {**S(11.2, 9, 7.05), **O(4000), 'max_mats': 7}, 'cottage': {**S(9.3, 8.1, 5.05), **O(4000), 'max_mats': 7},
 'garage_two_car': {**S(7, 7, 4.2), **O(1000), 'max_mats': 6}, 'shed': {**S(4, 3, 2.9), **O(1000), 'max_mats': 5}, 'shop_single': {**S(19.3, 10.15, 5.2), **O(4000), 'max_mats': 7}, 'fuel_island': {**S(5, 1.2, 1.9), **O(1500)}, 'house_l_ranch': {**S(16, 16, 4.9), **O(4000), 'max_mats': 7}, 'apartment_two_storey': {**S(20, 40, 6.6), **O(4000), 'max_mats': 7}, 'ranch_wide': {**S(11, 20, 4.9), **O(4000), 'max_mats': 7}, 'bungalow_deep': {**S(18.5, 9.5, 5.4), **O(4000), 'max_mats': 7}, 'house_two_storey_wide': {**S(11, 15, 8), **O(4000), 'max_mats': 7}, 'shop_box': {**S(27, 28, 5.2), **O(4000), 'max_mats': 7}, 'strip_mall': {**S(20, 48, 5.4), **O(4000), 'max_mats': 7}, 'warehouse': {**S(35, 50, 6), **O(4000), 'max_mats': 7}, 'big_box': {**S(63, 80, 7), **O(4000), 'max_mats': 7},
 'watertower': {**S(17, 17, 38), **O(6000), 'max_mats': 5}, 'tower': {**S(4, 15, 33), **O(5000), 'max_mats': 4}, 'fountain': {**S(5, 5, 2.2), **O(4000), 'max_mats': 5}, 'art': {**S(2.4, 2.4, 3.2), **O(3000), 'max_mats': 4}, 'picnic_table': {**S(1.5, 1.8, .76), **O()}, 'trash_can': {**S(.62, .62, 1.05), **O(2500)},
 'man': {**S(.34, .56, 1.8), **P}, 'woman': {**S(.34, .54, 1.76), **P},
 'man_2': {**S(.39, .56, 1.79), **P}, 'woman_2': {**S(.38, .54, 1.83), **P}, 'man_3': {**S(.45, .56, 1.77), **P}, 'man_4': {**S(.37, .62, 1.77), **P},
 'lighthouse': {**S(12, 8, 17), **O(12000), 'max_mats': 8}, 'pier_light': {**S(4, 4, 15), **O(8000), 'max_mats': 8}, 'bungalow': {**S(13, 8, 6.2), **O(10000), 'max_mats': 8}, 'two_flat': {**S(15, 7.6, 9.5), **O(10000), 'max_mats': 8}, 'storefront': {**S(18, 8, 8.5), **O(10000), 'max_mats': 8},
}
for n, d in D.items():
    d['kind'] = 'vehicle' if n in 'sedan hatchback suv pickup van police city_bus school_bus semi streetcar bicycle'.split() else 'aircraft' if n in 'light_plane airliner helicopter'.split() else 'building' if n in 'house_l_ranch ranch_wide bungalow_deep house_two_storey_wide apartment_two_storey shop_box strip_mall warehouse big_box ranch_house cape_cod cottage garage_two_car shed shop_single frame_house garage tavern church frame_house_2 school gas_station factory lighthouse pier_light bungalow two_flat storefront'.split() else 'person' if n in ('man', 'woman', 'man_2', 'woman_2', 'man_3', 'man_4') else 'tree' if n in 'maple maple_bare spruce'.split() else 'street'
json.dump(D, open('specs.json', 'w'), indent=1)
