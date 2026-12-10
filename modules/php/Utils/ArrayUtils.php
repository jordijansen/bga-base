<?php

namespace Bga\Games\mygamejj\Utils;

class ArrayUtils
{

    static function array_foreach($callback, $array) {
        foreach ($array as $key => $value) {
            $callback($value, $key);
        }
    }

    static function array_map_with_key($callback, $array)
    {
        $result = array();
        foreach ($array as $key => $value) {
            $result[$key] = $callback($value, $key);
        }
        return $result;
    }

    static function array_flatten(array $arrays) {
        $return = [];
        foreach ($arrays as $array) {
            $return = [...$return, ...$array];
        }
        return $return;
    }

    /**
     * @param array $array
     * @return int[]
     */
    static function array_ids(array $array): array
    {
        $result = [];
        foreach ($array as $item) {
            $result[] = $item->id;
        }
        return $result;
    }

    /**
     * @param array $array
     * @return array
     */
    static function array_types(array $array): array
    {
        $result = [];
        foreach ($array as $item) {
            $result[] = $item->type;
        }
        return $result;
    }

    /**
     * @param array $array
     */
    static function array_locations(array $array): array
    {
        $result = [];
        foreach ($array as $item) {
            $result[] = $item->location;
        }
        return $result;
    }

    /**
     * @param array $array
     */
    static function array_typeArgs(array $array): array
    {
        $result = [];
        foreach ($array as $item) {
            $result[] = $item->typeArg;
        }
        return $result;
    }

    static function forEach(array $array, $callback): array
    {
        foreach ($array as $item) {
            $callback($item);
        }
        return $array;
    }

}