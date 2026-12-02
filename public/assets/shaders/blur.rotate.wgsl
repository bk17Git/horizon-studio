struct EntryPointParams_std140_0
{
    @align(16) direction_0 : vec2<f32>,
    @align(8) origin_0 : vec2<f32>,
};

@binding(0) @group(0) var<uniform> entryPointParams_0 : EntryPointParams_std140_0;
@binding(1) @group(0) var entryPointParams_original_0 : texture_2d<f32>;

@binding(2) @group(0) var entryPointParams_sampler_0 : sampler;

@binding(3) @group(0) var entryPointParams_output_0 : texture_storage_2d<rgba16float, write>;

fn unpremultiplied_0( color_0 : vec4<f32>) -> vec3<f32>
{
    var _S1 : f32 = color_0.w;
    var _S2 : vec3<f32>;
    if(_S1 > 0.0f)
    {
        _S2 = color_0.xyz / vec3<f32>(_S1);
    }
    else
    {
        _S2 = vec3<f32>(0.0f);
    }
    return _S2;
}

fn srgb_to_linear_0( encoded_0 : vec3<f32>) -> vec3<f32>
{
    var magnitude_0 : vec3<f32> = abs(encoded_0);
    return vec3<f32>((vec3<i32>(sign((encoded_0))))) * select(pow((magnitude_0 + vec3<f32>(0.05499999970197678f)) / vec3<f32>(1.0549999475479126f), vec3<f32>(2.40000009536743164f)), magnitude_0 / vec3<f32>(12.92000007629394531f), magnitude_0 <= vec3<f32>(0.04044999927282333f));
}

fn premultiplied_srgb_to_linear_0( encoded_1 : vec4<f32>) -> vec4<f32>
{
    var _S3 : f32 = encoded_1.w;
    return vec4<f32>(vec3<f32>(_S3) * srgb_to_linear_0(unpremultiplied_0(encoded_1)), _S3);
}

fn is_outside_texture_0( _S4 : vec2<u32>) -> bool
{
    var w_0 : u32;
    var h_0 : u32;
    {var dim = textureDimensions((entryPointParams_output_0));((w_0)) = dim.x;((h_0)) = dim.y;};
    var _S5 : bool;
    if((_S4.x) >= w_0)
    {
        _S5 = true;
    }
    else
    {
        _S5 = (_S4.y) >= h_0;
    }
    return _S5;
}

@compute
@workgroup_size(16, 16, 1)
fn rotate(@builtin(global_invocation_id) gid_0 : vec3<u32>)
{
    var gid_1 : vec2<u32> = gid_0.xy;
    if(is_outside_texture_0(gid_1))
    {
        return;
    }
    var w_1 : u32;
    var h_1 : u32;
    {var dim = textureDimensions((entryPointParams_original_0));((w_1)) = dim.x;((h_1)) = dim.y;};
    var rotated_0 : vec2<f32> = entryPointParams_0.origin_0 + vec2<f32>(gid_1) + vec2<f32>(0.5f);
    var _S6 : f32 = rotated_0.x;
    var _S7 : f32 = rotated_0.y;
    var _S8 : f32 = f32(h_1);
    textureStore((entryPointParams_output_0), (gid_1), (premultiplied_srgb_to_linear_0((textureSampleLevel((entryPointParams_original_0), (entryPointParams_sampler_0), (vec2<f32>(entryPointParams_0.direction_0.x * _S6 - entryPointParams_0.direction_0.y * _S7, _S8 - (entryPointParams_0.direction_0.y * _S6 + entryPointParams_0.direction_0.x * _S7)) / vec2<f32>(f32(w_1), _S8)), (0.0f))))));
    return;
}

